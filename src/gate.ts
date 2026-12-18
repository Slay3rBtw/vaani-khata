// Free first check for Shop mode clips, so Sarvam credits are only spent on real khata talk.
// Uses Google's Gemini API free tier (key from https://aistudio.google.com/apikey). Gemini listens
// to the clip and answers yes/no; only "yes" clips go on to Sarvam for the accurate reading.
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

const MODELS = ['gemini-2.5-flash-lite', 'gemini-3.1-flash-lite'];
const URL = (m: string) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

async function toBase64(uri: string): Promise<{ data: string; mime: string }> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { data: btoa(s), mime: blob.type.split(';')[0] || 'audio/webm' };
  }
  return { data: await (new File(uri) as any).base64(), mime: 'audio/m4a' };
}

export interface GateResult {
  keep: boolean;
  heard?: string;
  /** true when Gemini could not be asked (no internet, rate limit): the caller decides. */
  unknown?: boolean;
}

export async function khataGate(key: string, uri: string, triggerWord: string): Promise<GateResult> {
  if (!key) return { keep: true, unknown: true };
  const audio = await toBase64(uri);
  const prompt = `You hear a short clip recorded by a phone lying on the counter of a small Indian shop. People may speak Kannada, Hindi, Malayalam, Tamil, Telugu, English or a mix.
Decide if the clip records a khata (credit ledger) entry: someone taking goods on credit, money being paid back or received, or a cash sale being noted, usually with a name and an amount (e.g. "Raju 3 crate water, 200 kotru, 150 baaki").
Ordinary talk, bargaining, asking prices, phone calls, TV or radio are NOT entries.${triggerWord ? `\nThe shopkeeper starts real entries with the word "${triggerWord}" (in any language or script). Without that word, answer false.` : ''}
Reply only with JSON: {"khata": true or false, "heard": "<what was said, max 20 words>"}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: audio.mime, data: audio.data } }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', maxOutputTokens: 200 },
  };
  for (const m of MODELS) {
    let res: Response;
    try {
      res = await fetch(URL(m), { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      return { keep: true, unknown: true };
    }
    if (res.status === 404) continue; // model retired: try the next one
    if (!res.ok) return { keep: true, unknown: true };
    try {
      const j = await res.json();
      const text: string = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '';
      const parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
      return { keep: parsed.khata === true, heard: parsed.heard };
    } catch {
      return { keep: true, unknown: true };
    }
  }
  return { keep: true, unknown: true };
}

export async function testGeminiKey(key: string): Promise<void> {
  const res = await fetch(URL(MODELS[0]), {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }], generationConfig: { maxOutputTokens: 5 } }),
  });
  if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? 'Google refused this Gemini key.' : `Gemini error ${res.status}`);
}
