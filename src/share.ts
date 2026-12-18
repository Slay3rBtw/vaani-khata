// Everything that leaves the phone: WhatsApp messages, PDF statements with a UPI QR, CSV and backups,
// plus local reminder notifications for the shopkeeper.
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { MSG } from './i18n';
import { AppData, balanceOf, Customer, fmtDate, itemsText, Lang, rupees, statement, Txn } from './logic';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const qrcode = require('qrcode-generator');

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Indian mobile number in the 91XXXXXXXXXX form WhatsApp links want. */
export function waNumber(phone?: string): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

export async function openWhatsApp(phone: string | undefined, text: string) {
  const n = waNumber(phone);
  const url = `https://wa.me/${n || ''}?text=${encodeURIComponent(text)}`;
  await Linking.openURL(url);
}

export const upiLink = (upi: string, shop: string, amount?: number) =>
  `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(shop || 'Shop')}${amount && amount > 0 ? `&am=${amount.toFixed(2)}` : ''}&cu=INR`;

const langOf = (d: AppData, c?: Customer | null): Lang => c?.lang || d.settings.msgLang || 'en';

export function receiptText(d: AppData, txn: Txn): string {
  const c = d.customers.find((x) => x.id === txn.customerId);
  const L = MSG[langOf(d, c)];
  const bal = c ? balanceOf(d, c.id) : 0;
  let s = L.receipt({
    shop: d.settings.shopName || 'Shop',
    name: c?.name || '',
    date: fmtDate(txn.at, true),
    items: itemsText(txn.items),
    total: txn.total ? rupees(txn.total) : undefined,
    paid: txn.paid ? rupees(txn.paid) : undefined,
    balance: rupees(bal),
  });
  if (bal > 0 && d.settings.upiId) s += '\n' + L.upi(d.settings.upiId);
  return s + '\n' + L.thanks;
}

export function reminderText(d: AppData, c: Customer): string {
  const L = MSG[langOf(d, c)];
  let s = L.reminder({ shop: d.settings.shopName || 'our shop', name: c.name, balance: rupees(balanceOf(d, c.id)) });
  if (d.settings.upiId) s += '\n' + L.upi(d.settings.upiId);
  return s + '\n' + L.thanks;
}

export function statementText(d: AppData, c: Customer, last = 10): string {
  const L = MSG[langOf(d, c)];
  const st = statement(d, c.id);
  const lines = st.lines.slice(-last).map(({ txn, balance }) => {
    const what = txn.total ? `${itemsText(txn.items) || '—'} ${rupees(txn.total)}` : '';
    const paid = txn.paid ? ` ✅ ${rupees(txn.paid)}` : '';
    return `${fmtDate(txn.at)}: ${what}${paid} → ${rupees(balance)}`;
  });
  let s = L.statementHead({ shop: d.settings.shopName || 'Shop', name: c.name, balance: rupees(st.closing) }) + '\n\n' + lines.join('\n');
  if (st.closing > 0 && d.settings.upiId) s += '\n\n' + L.upi(d.settings.upiId);
  return s;
}

export function qrSvg(text: string, size = 140): string {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n: number = qr.getModuleCount();
  const q = 2;
  let p = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) p += `M${x + q} ${y + q}h1v1h-1z`;
  const v = n + q * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${v} ${v}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${v}" height="${v}" fill="#fff"/><path d="${p}" fill="#000"/></svg>`;
}

export function statementHtml(d: AppData, c: Customer): string {
  const st = statement(d, c.id);
  const s = d.settings;
  const rows = st.lines
    .map(
      ({ txn, balance }) => `<tr><td>${esc(fmtDate(txn.at))}</td><td>${esc(itemsText(txn.items) || (txn.kind === 'payment' ? 'Payment' : ''))}${txn.note ? `<div class="n">${esc(txn.note)}</div>` : ''}</td>
      <td class="r">${txn.total ? esc(rupees(txn.total)) : ''}</td><td class="r g">${txn.paid ? esc(rupees(txn.paid)) : ''}</td><td class="r b">${esc(rupees(balance))}</td></tr>`
    )
    .join('');
  const qr = s.upiId && st.closing > 0 ? `<div class="qr">${qrSvg(upiLink(s.upiId, s.shopName, st.closing), 150)}<div>Scan to pay <b>${esc(rupees(st.closing))}</b><br/>UPI: ${esc(s.upiId)}</div></div>` : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
  @page { margin: 28px; } body { font-family: -apple-system, Roboto, 'Noto Sans', Arial, sans-serif; color: #15171C; }
  h1 { margin: 0; font-size: 24px; color: #0E6B4E; } .sub { color: #5D616B; margin: 2px 0 16px; }
  .box { display: flex; justify-content: space-between; background: #F1EFE7; border-radius: 12px; padding: 14px 16px; margin-bottom: 14px; }
  .big { font-size: 26px; font-weight: 800; color: ${st.closing > 0 ? '#B3261E' : '#1E7F4F'}; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; } th { text-align: left; color: #5D616B; border-bottom: 2px solid #15171C; padding: 6px 4px; }
  td { border-bottom: 1px solid #E2E2DE; padding: 7px 4px; vertical-align: top; } .r { text-align: right; white-space: nowrap; } .g { color: #1E7F4F; } .b { font-weight: 700; }
  .n { color: #5D616B; font-size: 11px; } .qr { display: flex; gap: 16px; align-items: center; margin-top: 20px; font-size: 15px; } .foot { margin-top: 24px; color: #8A8D94; font-size: 11px; }
  </style></head><body>
  <h1>${esc(s.shopName || 'Shop')}</h1><div class="sub">${esc(s.shopPhone || '')}</div>
  <div class="box"><div><div style="color:#5D616B">Account statement</div><div style="font-size:19px;font-weight:700">${esc(c.name)}</div><div style="color:#5D616B">${esc(c.phone || '')}</div></div>
  <div style="text-align:right"><div style="color:#5D616B">Balance due · ${esc(fmtDate(Date.now()))}</div><div class="big">${esc(rupees(st.closing))}</div></div></div>
  <table><tr><th>Date</th><th>Details</th><th class="r">Goods</th><th class="r">Paid</th><th class="r">Balance</th></tr>${rows}</table>
  ${qr}<div class="foot">Made with Vaani Khata</div></body></html>`;
}

async function shareFile(uri: string, mimeType: string, dialogTitle: string) {
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType, dialogTitle, UTI: mimeType === 'application/pdf' ? 'com.adobe.pdf' : undefined });
  else throw new Error('Sharing is not available on this device');
}

export async function sharePdf(html: string, name: string) {
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const dest = new File(Paths.cache, name.replace(/[^\w.-]+/g, '_'));
  try {
    if (dest.exists) dest.delete();
    new File(uri).copy(dest);
    await shareFile(dest.uri, 'application/pdf', name);
  } catch {
    await shareFile(uri, 'application/pdf', name);
  }
}

export async function shareTextFile(name: string, text: string, mimeType: string) {
  if (Platform.OS === 'web') {
    const a = (globalThis as any).document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
    a.download = name;
    a.click();
    return;
  }
  const f = new File(Paths.cache, name.replace(/[^\w.-]+/g, '_'));
  if (f.exists) f.delete();
  f.create();
  f.write(text);
  await shareFile(f.uri, mimeType, name);
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function ledgerCsv(d: AppData): string {
  const name = new Map(d.customers.map((c) => [c.id, c]));
  const head = ['Date', 'Customer', 'Phone', 'Type', 'Items', 'Goods (Rs)', 'Paid (Rs)', 'Change (Rs)', 'Note', 'Spoken note'];
  const rows = [...d.txns]
    .sort((a, b) => a.at - b.at)
    .map((x) => {
      const c = x.customerId ? name.get(x.customerId) : undefined;
      return [fmtDate(x.at, true), c?.name || 'Walk-in', c?.phone || '', x.kind, itemsText(x.items), x.total, x.paid, x.total - x.paid, x.note || '', x.transcript || ''];
    });
  return '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function balancesCsv(d: AppData): string {
  const head = ['Customer', 'Phone', 'Balance (Rs)'];
  const rows = d.customers.map((c) => [c.name, c.phone || '', balanceOf(d, c.id)]);
  return '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

// ---------------------------------------------------------------- reminders for the shopkeeper

let handlerSet = false;
export async function scheduleReminder(title: string, body: string, at: number): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!handlerSet) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    handlerSet = true;
  }
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) throw new Error('Allow notifications for Vaani Khata in your phone settings to get reminders.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Payment reminders', importance: Notifications.AndroidImportance.HIGH });
  }
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'reminders' },
  });
}
