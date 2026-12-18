// Speech-to-text and entry extraction through Sarvam AI (https://docs.sarvam.ai).
// - Saaras v4 turns the shopkeeper's voice note into text. It is trained for 22 Indian languages and
//   for code-mixed speech ("Raju anna 3 crate water tagondru"), and takes "keyterms" (our customer
//   and product names) so names come out right.
// - Sarvam 105B reads the text and returns structured khata entries as JSON. The app then checks every
//   name against the real customer list and re-does the arithmetic (see draftFromAi in logic.ts).
import { File, UploadType } from 'expo-file-system';
import { waitForFile } from './audio';
import { Platform } from 'react-native';
import { AiEntry, AppData, Customer, Draft, DraftEntry, draftFromAi, newId, normName, offlineParse, Product, SpeechLang, balances, fmtDate } from './logic';

const BASE = 'https://api.sarvam.ai';

export class AiError extends Error {
  constructor(message: string, public kind: 'nokey' | 'offline' | 'auth' | 'quota' | 'server' | 'bad') {
    super(message);
  }
}

function classify(status: number, body: string): AiError {
  if (status === 401 || status === 403) return new AiError('The Sarvam API key was refused. Check it in Settings.', 'auth');
  if (status === 429 || /credit|quota|limit/i.test(body)) return new AiError('Sarvam says the free credits or rate limit ran out.', 'quota');
  if (status >= 500) return new AiError('Sarvam is having trouble right now. The note is saved and will be retried.', 'server');
  return new AiError(`Sarvam error ${status}: ${body.slice(0, 160)}`, 'bad');
}

async function post(path: string, key: string, init: { body: any; json?: boolean }, timeoutMs = 45000): Promise<any> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: 'POST',
      headers: { 'api-subscription-key': key, ...(init.json ? { 'Content-Type': 'application/json' } : {}) },
      body: init.json ? JSON.stringify(init.body) : init.body,
      signal: ctl.signal,
    });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new AiError('Sarvam took too long to answer. The note is saved; tap Retry.', 'server');
    throw new AiError(`Could not reach Sarvam (${e?.message || e}). The note is saved; tap Retry when you are online.`, 'offline');
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  if (!res.ok) throw classify(res.status, text);
  try {
    return JSON.parse(text);
  } catch {
    throw new AiError('Sarvam sent back something unexpected.', 'bad');
  }
}

/** Names the speech model should listen for. Sarvam allows up to 50. */
const COMMON_TERMS = ['chips', 'biscuit', 'packet', 'pack', 'bought', 'took', 'paid', 'balance', 'baaki', 'milk', 'bread', 'eggs', 'rice', 'sugar', 'oil', 'dal', 'atta', 'soap', 'shampoo', 'tea', 'coffee', 'cool drink', 'water', 'cigarette', 'GPay', 'PhonePe'];

export function keyterms(customers: Customer[], products: Product[]): string[] {
  const out: string[] = [];
  const push = (s?: string) => s && s.trim() && !out.includes(s.trim()) && out.push(s.trim());
  // Most recent customers first: they are the most likely to be spoken about.
  [...customers].sort((a, b) => b.createdAt - a.createdAt).forEach((c) => { push(c.name); c.aliases.slice(0, 1).forEach(push); });
  products.forEach((p) => push(p.name));
  // Everyday shop words, so short item names aren't misheard ("chips", not "ships").
  COMMON_TERMS.forEach(push);
  return out.slice(0, 50);
}

export async function transcribe(
  key: string,
  audio: { uri: string; mime?: string },
  lang: SpeechLang,
  terms: string[],
  mode: 'codemix' | 'transcribe' = 'codemix'
): Promise<{ transcript: string; language?: string }> {
  if (!key) throw new AiError('Add your Sarvam API key in Settings to read voice notes.', 'nokey');
  const fields: Record<string, string> = { model: 'saaras:v4', mode, language_code: lang || 'unknown' };
  if (terms.length) fields.keyterms = JSON.stringify(terms);
  let r: any;
  if (Platform.OS === 'web') {
    const form = new FormData();
    const blob = await (await fetch(audio.uri)).blob();
    form.append('file', blob, 'note.' + (blob.type.includes('webm') ? 'webm' : blob.type.includes('ogg') ? 'ogg' : 'm4a'));
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    r = await post('/speech-to-text', key, { body: form });
  } else {
    // Native multipart upload straight from the file on disk (more reliable than fetch + FormData on phones).
    const ready = await waitForFile(audio.uri);
    const file = new File(audio.uri);
    if (!ready || !file.exists) throw new AiError('The recording file is missing. Please record the note again.', 'bad');
    let res;
    try {
      res = await file.upload(BASE + '/speech-to-text', {
        httpMethod: 'POST',
        uploadType: UploadType.MULTIPART,
        fieldName: 'file',
        mimeType: audio.mime || (/\.wav$/i.test(audio.uri) ? 'audio/wav' : /\.caf$/i.test(audio.uri) ? 'audio/x-caf' : 'audio/mp4'),
        headers: { 'api-subscription-key': key },
        parameters: fields,
      });
    } catch (e: any) {
      throw new AiError(`Could not reach Sarvam (${e?.message || e}). The note is saved; tap Retry when you are online.`, 'offline');
    }
    if (res.status < 200 || res.status >= 300) throw classify(res.status, res.body || '');
    try {
      r = JSON.parse(res.body);
    } catch {
      throw new AiError('Sarvam sent back something unexpected.', 'bad');
    }
  }
  return { transcript: String(r.transcript || '').trim(), language: r.language_code };
}

const SYSTEM = `You are the bookkeeper for a small Indian shop (kirana, flower stall, canteen, auto stand, vegetable cart). The shopkeeper speaks short notes, often mixing Kannada, Hindi, Malayalam, Tamil, Telugu, Marathi, Bengali and English. Turn each note into khata (credit ledger) entries.

Rules:
- One entry per customer mentioned. A note can contain several customers.
- customer_id: the id from the CUSTOMERS list if the spoken name is clearly that person (ignore honorifics like anna, akka, bhai, ji, sir, amma, chechi, chetta, garu, avaru, uncle, aunty, and nicknames that are obvious variants). Otherwise null.
- customer_name: the person's name as spoken, written in Latin letters if it is a new customer (e.g. "Manjunath"), else the list name. Use "" for walk-in cash sales with no name.
- type: "credit" when goods were given (whether or not something was paid now), "payment" when the customer only paid money back, "cash" for a fully-paid sale with no named customer.
- items: what was taken, with qty, unit (kg, g, litre, packet, crate, dozen, piece, mora, plate, bottle, bag...), rate (price per unit) and amount (line total), using null when not said. Use the PRODUCTS list names and prices when an item matches.
- total: value of goods given in this entry (0 for a pure payment). paid: money received now. balance_stated: the balance/baaki/udhaar amount if the speaker said one, else null. If only paid and balance are said, total = paid + balance.
- Understand number words in every language: e.g. Kannada nooraivattu=150, innooru=200, aidu nooru=500, saavira=1000; Hindi dedh sau=150, dhai sau=250, pachchees=25, saadhe teen=3.5, sava=1.25; Malayalam nooru=100, anjuru=500, aayiram=1000, ara kilo=0.5 kg; Tamil nooru=100, aayiram=1000; Telugu vanda=100, veyyi=1000. "1.5k" = 1500. Amounts are rupees.
- A TAB (khata/udhaar) is the default for a named customer: "Yohan bought chips for 20" with no payment mentioned, "Yohan owes me 20", "put 20 on Yohan's tab", "Yohan has to give 20", "20 udhaar likho", "khate mein likh do", "kodbeku", "tharanam" all mean type "credit" with total = that amount and paid = 0. Items can be empty when only an amount is said.
- Words for paid: paid, kotru/kottaru/kottidare (kn), diya/diye/jama (hi), thannu/koduthu (ml), kuduthaanga (ta), ichharu/ichadu (te), gpay, phonepe, upi, cash. Words for still owed: baaki/bakki/balance/udhaar/credit/due/pending/kadan.
- phone: the customer's mobile number if it is spoken (10 digits; it may be said digit by digit, in groups, with "double"/"triple", or in any language's number words), digits only. Else null. Never treat a phone number as an amount.
- due_in_days if they say when it will be paid ("next week" = 7, "tomorrow" = 1, "monday" = days until Monday), else null.
- note: anything else useful in short English (e.g. "will pay on Friday", "paid by GPay"). Else null.
- confidence: 0 to 1, how sure you are this entry is exactly right. Lower it if the name, amounts or items were unclear.
- Speech recognition often glues or splits words: "bought one pack of chips" can arrive as "bone pack of chips" or "bone chips", "two" as "to"/"too", "for" as "four", "ate" as "eight". Rebuild what the shopkeeper meant: item names are real shop goods (chips, biscuits, milk...), never leftovers of verbs or numbers. Keep qty, unit and price out of the item name.
- Notes may have spelling mistakes, missing spaces or speech-recognition slips (paod = paid, balnce = balance, rs200 = ₹200, Raj for Raju). Read through them to what was meant.
- If CURRENT CUSTOMER is given and no other name is said, the entry is for that customer.
- Never invent amounts that were not said or that can't be computed from the PRODUCTS prices.

Reply with only a JSON object of this shape:
{"entries":[{"customer_id":string|null,"customer_name":string,"type":"credit"|"payment"|"cash","items":[{"name":string,"qty":number|null,"unit":string|null,"rate":number|null,"amount":number|null}],"total":number,"paid":number,"balance_stated":number|null,"due_in_days":number|null,"note":string|null,"phone":string|null,"confidence":number}]}`;

const HANDS_FREE = `\n\nHANDS-FREE CLIP: this was picked up by an always-on microphone in the shop. It may be ordinary conversation, bargaining, a phone call or the radio. Only return an entry if the speech clearly records a sale on credit, money received, or a cash sale for the khata (for example the shopkeeper telling the phone "Raju 200 kotru"). Questions like "how much is rice?" or prices being discussed are NOT entries. If unsure, return {"entries": []}.`;

function contextBlock(d: AppData): string {
  const bal = balances(d);
  const cust = d.customers
    .slice(0, 300)
    .map((c) => `${c.id} | ${c.name}${c.aliases.length ? ' (also: ' + c.aliases.slice(0, 4).join(', ') + ')' : ''} | owes ${bal.get(c.id) || 0}`)
    .join('\n');
  const prod = d.products.map((p) => `${p.name}${p.aliases.length ? ' (' + p.aliases.join(', ') + ')' : ''}${p.price != null ? ' | ₹' + p.price + (p.unit ? '/' + p.unit : '') : ''}`).join('\n');
  return `TODAY: ${fmtDate(Date.now())} (${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]})\n\nCUSTOMERS (id | name | current balance):\n${cust || '(none yet)'}\n\nPRODUCTS:\n${prod || '(none)'}`;
}

function parseJson(s: string): any {
  const cleaned = s.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(json)?/g, '');
  const a = cleaned.indexOf('{');
  const b = cleaned.lastIndexOf('}');
  if (a < 0 || b < a) throw new AiError('The AI did not return an entry.', 'bad');
  return JSON.parse(cleaned.slice(a, b + 1));
}

export async function extract(key: string, model: string, d: AppData, transcript: string, hint?: Customer, handsFree = false): Promise<DraftEntry[]> {
  if (!key) throw new AiError('No Sarvam API key.', 'nokey');
  const body: any = {
    model: model || 'sarvam-105b',
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: contextBlock(d) + (hint ? `\n\nCURRENT CUSTOMER: ${hint.id} | ${hint.name}` : '') + (handsFree ? HANDS_FREE : '') + '\n\nNOTE:\n' + transcript },
    ],
    temperature: 0.1,
    max_tokens: 2500,
    response_format: { type: 'json_object' },
  };
  if (body.model === 'sarvam-105b') body.reasoning_effort = 'low';
  const r = await post('/v2/chat/completions', key, { body, json: true }, 60000);
  const content: string = r?.choices?.[0]?.message?.content || '';
  const parsed = parseJson(content);
  const entries: AiEntry[] = Array.isArray(parsed?.entries) ? parsed.entries : Array.isArray(parsed) ? parsed : [parsed];
  const ctx = { customers: d.customers, products: d.products };
  return entries
    .map((e) => (hint && !e.customer_id && !e.customer_name ? { ...e, customer_id: hint.id, customer_name: hint.name } : e))
    .map((e) => draftFromAi(e, ctx))
    .filter((e) => e.total || e.paid || e.items.length);
}

/**
 * A spoken correction on the check screen ("no, paid 300", "Fatima also took milk"). The model edits the
 * current entries rather than re-reading the note, and a corrected name is kept exactly as said.
 */
export async function correct(key: string, model: string, d: AppData, transcript: string, current: DraftEntry[], said: string[]): Promise<DraftEntry[]> {
  if (!key) throw new AiError('No Sarvam API key.', 'nokey');
  const now = current.map((e) => ({ customer_id: e.customerId, customer_name: e.customerName, type: e.kind, items: e.items.map((i) => ({ name: i.name, qty: i.qty ?? null, unit: i.unit ?? null, rate: i.rate ?? null, amount: i.amount ?? null })), total: e.total, paid: e.paid, balance_stated: null, due_in_days: null, note: e.note ?? null, phone: e.phone ?? null, confidence: 1 }));
  const body: any = {
    model: model || 'sarvam-105b',
    messages: [
      { role: 'system', content: SYSTEM },
      {
        role: 'user',
        content:
          contextBlock(d) +
          '\n\nORIGINAL NOTE:\n' + transcript +
          '\n\nCURRENT ENTRIES (what the app understood so far):\n' + JSON.stringify({ entries: now }) +
          '\n\nCORRECTION SPOKEN BY THE SHOPKEEPER' + (said.length > 1 ? ' (speech recognition alternatives, best first)' : '') + ':\n' + said.map((x) => '- ' + x).join('\n') +
          '\n\nApply the correction to the CURRENT ENTRIES and return all entries in the same JSON shape. The correction always wins over the original note. Change only what the shopkeeper corrected. If they correct a customer name, write the new name exactly as they said it now (Latin letters) and set customer_id to null unless that corrected name is exactly a listed customer; never swap it for a similar-sounding listed name.',
      },
    ],
    temperature: 0.1,
    max_tokens: 2500,
    response_format: { type: 'json_object' },
  };
  if (body.model === 'sarvam-105b') body.reasoning_effort = 'low';
  const r = await post('/v2/chat/completions', key, { body, json: true }, 60000);
  const parsed = parseJson(r?.choices?.[0]?.message?.content || '');
  const entries: AiEntry[] = Array.isArray(parsed?.entries) ? parsed.entries : [];
  const ctx = { customers: d.customers, products: d.products };
  return entries
    .map((e) => {
      // A name that didn't change keeps its customer; a changed one must match exactly or becomes new.
      const same = current.find((c) => c.customerName && normName(c.customerName) === normName(e.customer_name || ''));
      return same ? { ...draftFromAi({ ...e, customer_id: same.customerId }, ctx), customerId: same.customerId, customerName: same.customerName, isNewCustomer: same.isNewCustomer } : draftFromAi(e, ctx, Date.now(), true);
    })
    .filter((e) => e.total || e.paid || e.items.length);
}

/** Full pipeline for text: AI when possible, otherwise the offline parser. */
export async function textToDraft(key: string, d: AppData, text: string, extra: Partial<Draft> = {}, hint?: Customer): Promise<Draft> {
  let entries: DraftEntry[] = [];
  let engine: Draft['engine'] = 'ai';
  try {
    entries = await extract(key, d.settings.llmModel, d, text, hint);
  } catch (e) {
    if (e instanceof AiError && (e.kind === 'auth' || e.kind === 'quota') && key) throw e;
    engine = 'offline';
    entries = offlineParse(text, { customers: d.customers, products: d.products });
  }
  if (!entries.length) {
    engine = 'offline';
    entries = offlineParse(text, { customers: d.customers, products: d.products });
  }
  if (hint) entries = entries.map((e) => (e.customerId || (e.isNewCustomer && engine === 'ai') ? e : { ...e, customerId: hint.id, customerName: hint.name, isNewCustomer: false, warnings: e.warnings.filter((w) => w !== 'no_customer') }));
  return { id: newId(), at: Date.now(), transcript: text, source: 'text', entries, engine, ...extra };
}

export async function testKey(key: string): Promise<string> {
  const r = await post(
    '/v2/chat/completions',
    key,
    { body: { model: 'sarvam-105b', messages: [{ role: 'user', content: 'Reply with the word OK.' }], max_tokens: 400, reasoning_effort: null }, json: true },
    30000
  );
  return String(r?.choices?.[0]?.message?.content || 'OK');
}
