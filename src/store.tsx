import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { AiError, extract, keyterms, transcribe } from './ai';
import { File } from 'expo-file-system';
import { AppData, cleanPhone, Customer, hasTrigger, defaultSettings, Draft, DraftEntry, emptyData, Lang, newId, normName, offlineParse, Settings, Txn, VoiceNote } from './logic';
import { tr } from './i18n';

const KEY = 'vaanikhata.data.v1';
const STORES_KEY = 'vaanikhata.stores.v1';
/** The first store keeps the original key so existing data carries over. */
const dataKey = (id: string) => (id === 'main' ? KEY : `${KEY}.${id}`);

export interface StoreRef { id: string; name: string }

function hydrate(s: string | null): AppData {
  if (!s) return emptyData();
  const d = JSON.parse(s) as AppData;
  if (!d || d.version !== 1) return emptyData();
  return { ...emptyData(), ...d, settings: { ...defaultSettings, ...d.settings }, notes: (d.notes || []).map((n) => ({ ...n, status: n.status === 'working' ? 'pending' : n.status })) };
}
const API_KEY = 'vaanikhata.sarvam';

async function readSecret(name = API_KEY): Promise<string> {
  try {
    if (Platform.OS === 'web') return (globalThis as any).localStorage?.getItem(name) || '';
    return (await SecureStore.getItemAsync(name)) || '';
  } catch {
    return '';
  }
}
async function writeSecret(v: string, name = API_KEY) {
  if (Platform.OS === 'web') (globalThis as any).localStorage?.setItem(name, v);
  else if (v) await SecureStore.setItemAsync(name, v);
  else await SecureStore.deleteItemAsync(name);
}

interface Store {
  data: AppData;
  loaded: boolean;
  t: (k: string) => string;
  lang: Lang;
  apiKey: string;
  setApiKey: (k: string) => Promise<void>;
  online: boolean;
  update: (fn: (d: AppData) => AppData, label?: string) => void;
  undo: () => string | null;
  canUndo: boolean;
  setSettings: (p: Partial<Settings>) => void;
  replaceAll: (d: AppData) => void;
  /** Read a recorded note. Resolves with the draft, or null if it was queued for later. */
  processNote: (note: VoiceNote, hint?: Customer) => Promise<Draft | null>;
  addNote: (note: VoiceNote) => void;
  /** Save confirmed entries to the ledger. Creates new customers as needed. Returns the saved txns. */
  commitDraft: (draft: Draft, entries: DraftEntry[]) => Txn[];
  busyNotes: Set<string>;
  /** Shops on this phone, each with its own customers and khata. */
  stores: StoreRef[];
  storeId: string;
  switchStore: (id: string) => Promise<void>;
  addStore: (name: string) => Promise<void>;
  deleteStore: (id: string) => Promise<void>;
  /** Clear every customer, entry, note and draft of the current store. Settings and products stay. */
  resetStore: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const [apiKey, setKey] = useState('');
  const [online, setOnline] = useState(true);
  const [busyNotes, setBusy] = useState<Set<string>>(new Set());
  const history = useRef<{ data: AppData; label: string }[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const keyRef = useRef(apiKey);
  keyRef.current = apiKey;
  const [stores, setStores] = useState<StoreRef[]>([{ id: 'main', name: '' }]);
  const [storeId, setStoreId] = useState('main');
  const storeRef = useRef('main');

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(STORES_KEY), readSecret()])
      .then(async ([st, k]) => {
        setKey(k);
        const meta = st ? (JSON.parse(st) as { active: string; list: StoreRef[] }) : null;
        const list = meta?.list?.length ? meta.list : [{ id: 'main', name: '' }];
        const active = list.some((x) => x.id === meta?.active) ? meta!.active : list[0].id;
        setStores(list);
        setStoreId(active);
        storeRef.current = active;
        setData(hydrate(await AsyncStorage.getItem(dataKey(active))));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // Save the current store's data (debounced), into that store's own key.
  useEffect(() => {
    if (!loaded) return;
    const id = storeRef.current;
    const h = setTimeout(() => AsyncStorage.setItem(dataKey(id), JSON.stringify(data)).catch(() => {}), 150);
    return () => clearTimeout(h);
  }, [data, loaded]);

  // Keep the store list's names in step with each shop's name.
  useEffect(() => {
    if (!loaded) return;
    setStores((l) => {
      const name = data.settings.shopName;
      if (l.find((x) => x.id === storeId)?.name === name) return l;
      return l.map((x) => (x.id === storeId ? { ...x, name } : x));
    });
  }, [data.settings.shopName, storeId, loaded]);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORES_KEY, JSON.stringify({ active: storeId, list: stores })).catch(() => {});
  }, [stores, storeId, loaded]);

  const update = useCallback((fn: (d: AppData) => AppData, label = 'change') => {
    history.current.push({ data: dataRef.current, label });
    if (history.current.length > 50) history.current.shift();
    setCanUndo(true);
    const next = fn(dataRef.current);
    dataRef.current = next;
    setData(next);
  }, []);

  // Changes that shouldn't be undoable (queue bookkeeping).
  const quiet = useCallback((fn: (d: AppData) => AppData) => {
    const next = fn(dataRef.current);
    dataRef.current = next;
    setData(next);
  }, []);

  const undo = useCallback(() => {
    const h = history.current.pop();
    setCanUndo(history.current.length > 0);
    if (!h) return null;
    dataRef.current = h.data;
    setData(h.data);
    return h.label;
  }, []);

  const setSettings = useCallback((p: Partial<Settings>) => quiet((d) => ({ ...d, settings: { ...d.settings, ...p } })), [quiet]);
  const replaceAll = useCallback((d: AppData) => update(() => d, 'restore'), [update]);
  const setApiKey = useCallback(async (k: string) => {
    await writeSecret(k.trim());
    setKey(k.trim());
  }, []);

  const addNote = useCallback((n: VoiceNote) => quiet((d) => ({ ...d, notes: [...d.notes.filter((x) => x.id !== n.id), n] })), [quiet]);

  const running = useRef(new Set<string>());
  const processNote = useCallback(
    async (note: VoiceNote, hint?: Customer): Promise<Draft | null> => {
      if (running.current.has(note.id)) return null;
      running.current.add(note.id);
      setBusy(new Set(running.current));
      const setStatus = (status: VoiceNote['status'], error?: string) =>
        quiet((d) => ({ ...d, notes: d.notes.map((x) => (x.id === note.id ? { ...x, status, error } : x)) }));
      try {
        setStatus('working');
        const d = dataRef.current;
        const drop = () => {
          quiet((x) => ({ ...x, notes: x.notes.filter((n) => n.id !== note.id) }));
          if (Platform.OS !== 'web') try { new File(note.uri).delete(); } catch {}
          return null;
        };
        const { transcript, language } = await transcribe(keyRef.current, { uri: note.uri }, note.speechLang, keyterms(d.customers, d.products));
        if (note.handsFree && (!transcript || (!note.keywordOk && !hasTrigger(transcript, d.settings.triggerWord || 'khata')))) return drop();
        if (!transcript) throw new AiError('Could not hear anything in that note. Try again a little closer to the phone.', 'bad');
        let entries: DraftEntry[];
        let engine: Draft['engine'] = 'ai';
        try {
          entries = await extract(keyRef.current, d.settings.llmModel, dataRef.current, transcript, hint, note.handsFree);
          if (!entries.length) {
            if (note.handsFree) return drop(); // just shop talk
            throw new Error('empty');
          }
        } catch (e) {
          if (e instanceof AiError && e.kind === 'offline') throw e;
          if (note.handsFree) throw e;
          engine = 'offline';
          entries = offlineParse(transcript, { customers: d.customers, products: d.products });
          if (hint) entries = entries.map((e) => (e.customerId ? e : { ...e, customerId: hint.id, customerName: hint.name, isNewCustomer: false, warnings: e.warnings.filter((w) => w !== 'no_customer') }));
        }
        const draft: Draft = { id: newId(), at: note.at, transcript, speechLang: language, audioUri: note.uri, source: 'voice', entries, engine };
        quiet((x) => ({ ...x, notes: x.notes.filter((n) => n.id !== note.id), drafts: [...x.drafts, draft] }));
        return draft;
      } catch (e: any) {
        const kind = e instanceof AiError ? e.kind : 'bad';
        setStatus(kind === 'offline' || kind === 'server' || kind === 'nokey' ? 'pending' : 'failed', e?.message || String(e));
        throw e;
      } finally {
        running.current.delete(note.id);
        setBusy(new Set(running.current));
      }
    },
    [quiet]
  );

  // Offline-first: when the network comes back, read every waiting note.
  useEffect(() => {
    const sub = Network.addNetworkStateListener((s) => setOnline(!!s.isConnected && s.isInternetReachable !== false));
    Network.getNetworkStateAsync().then((s) => setOnline(!!s.isConnected && s.isInternetReachable !== false)).catch(() => {});
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!loaded || !online || !apiKey) return;
    dataRef.current.notes.filter((n) => n.status === 'pending').forEach((n) => processNote(n).catch(() => {}));
  }, [online, loaded, apiKey, processNote]);

  const commitDraft = useCallback(
    (draft: Draft, entries: DraftEntry[]) => {
      const saved: Txn[] = [];
      update((d) => {
        const customers = [...d.customers];
        for (const e of entries) {
          let cid = e.customerId;
          const name = e.customerName.trim();
          const phone = cleanPhone(e.phone) || undefined;
          // Same new name twice (e.g. saving several notes at once): reuse the customer just made.
          if (!cid && name && e.kind !== 'cash') cid = customers.find((c) => normName(c.name) === normName(name))?.id ?? null;
          if (!cid && name && e.kind !== 'cash') {
            const c: Customer = { id: newId(), name, phone, aliases: [], noPhone: e.noPhone && !phone ? true : undefined, createdAt: Date.now() };
            customers.push(c);
            cid = c.id;
          } else if (cid && (phone || e.noPhone)) {
            // A number spoken with the entry becomes the customer's WhatsApp number.
            const i = customers.findIndex((c) => c.id === cid);
            if (i >= 0 && phone && customers[i].phone !== phone) customers[i] = { ...customers[i], phone, noPhone: undefined };
            else if (i >= 0 && !phone && e.noPhone && !customers[i].phone) customers[i] = { ...customers[i], noPhone: true };
          }
          saved.push({
            id: newId(),
            customerId: e.kind === 'cash' && !cid ? null : cid,
            kind: e.kind,
            items: e.items,
            total: e.total,
            paid: e.paid,
            note: e.note,
            at: draft.at,
            dueAt: e.dueAt,
            source: draft.source,
            transcript: draft.transcript,
            audioUri: draft.audioUri,
            speechLang: draft.speechLang,
          });
        }
        return { ...d, customers, txns: [...d.txns, ...saved], drafts: d.drafts.filter((x) => x.id !== draft.id) };
      }, 'entry');
      return saved;
    },
    [update]
  );

  const switchStore = useCallback(async (id: string) => {
    if (id === storeRef.current) return;
    await AsyncStorage.setItem(dataKey(storeRef.current), JSON.stringify(dataRef.current)).catch(() => {});
    const next = hydrate(await AsyncStorage.getItem(dataKey(id)));
    history.current = [];
    setCanUndo(false);
    storeRef.current = id;
    dataRef.current = next;
    setStoreId(id);
    setData(next);
  }, []);

  const addStore = useCallback(async (name: string) => {
    const id = newId();
    const cur = dataRef.current.settings;
    // A new shop starts empty but keeps this phone's languages and keyword.
    const fresh: AppData = { ...emptyData(), settings: { ...defaultSettings, uiLang: cur.uiLang, msgLang: cur.msgLang, speechLang: cur.speechLang, triggerWord: cur.triggerWord, ownerName: cur.ownerName, shopName: name.trim(), onboarded: true } };
    await AsyncStorage.setItem(dataKey(id), JSON.stringify(fresh));
    setStores((l) => [...l, { id, name: name.trim() }]);
    await switchStore(id);
  }, [switchStore]);

  const deleteStore = useCallback(async (id: string) => {
    if (id === storeRef.current) return;
    await AsyncStorage.removeItem(dataKey(id)).catch(() => {});
    setStores((l) => l.filter((x) => x.id !== id));
  }, []);

  const resetStore = useCallback(() => {
    update((d) => ({ ...d, customers: [], txns: [], notes: [], drafts: [] }), 'reset');
  }, [update]);

  const lang = data.settings.uiLang;
  const t = useCallback((k: string) => tr(lang, k), [lang]);

  const value = useMemo<Store>(
    () => ({ data, loaded, t, lang, apiKey, setApiKey, online, update, undo, canUndo, setSettings, replaceAll, processNote, addNote, commitDraft, busyNotes, stores, storeId, switchStore, addStore, deleteStore, resetStore }),
    [data, loaded, t, lang, apiKey, setApiKey, online, update, undo, canUndo, setSettings, replaceAll, processNote, addNote, commitDraft, busyNotes, stores, storeId, switchStore, addStore, deleteStore, resetStore]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
