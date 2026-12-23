import { Platform } from 'react-native';
import { Task, dateKey } from './store';

// Android uygulaması (WebView) sayfaya `TakvimAndroid` köprüsünü ekler; yerel taraf bildirimleri zamanlar.
// Tarayıcıda köprü yoktur ve bu fonksiyon hiçbir şey yapmaz.
type Bridge = {
  setReminders: (json: string) => void;
  getChats?: () => string;
  setChat?: (name: string, on: boolean) => void;
  setPersonal?: (on: boolean) => void;
  setClear?: (on: boolean) => void;
  openSettings?: () => void;
};

const bridge = () => (Platform.OS === 'web' ? (globalThis as unknown as { TakvimAndroid?: Bridge }).TakvimAndroid : undefined);

// WhatsApp kaynakları: telefondaki uygulamanın bildirimlerde gördüğü sohbetler ve hangilerinin özete alınacağı
export type WaChat = { name: string; on: boolean; n: number };
export type WaSources = { personal: boolean; clear: boolean; chats: WaChat[] };

export function getWaSources(): WaSources | null {
  const b = bridge();
  if (!b?.getChats) return null;
  try {
    return JSON.parse(b.getChats()) as WaSources;
  } catch {
    return null;
  }
}
export const setWaChat = (name: string, on: boolean) => bridge()?.setChat?.(name, on);
export const setWaPersonal = (on: boolean) => bridge()?.setPersonal?.(on);
export const setWaClear = (on: boolean) => bridge()?.setClear?.(on);
export const openPhoneSettings = () => bridge()?.openSettings?.();

export function pushReminders(tasks: Task[], logs: Record<string, Record<string, number>>) {
  if (Platform.OS !== 'web') return;
  const b = bridge();
  if (!b) return;
  const today = dateKey(new Date());
  const items = tasks.filter((t) => !t.archived && t.remind).map((t) => ({
    id: t.id,
    name: t.name,
    time: t.remind,
    days: t.remindOnce ? '' : t.remindDays || '1234567',
    // Tek seferlik: Android o günün saatinde bir kez çalar, sonra tekrarlamaz
    once: !!t.remindOnce,
    date: t.remindDate || '',
  }));
  // Bugün yapılmış görevler için bildirim gösterilmez
  const done = { date: today, ids: Object.keys(logs[today] ?? {}) };
  try {
    b.setReminders(JSON.stringify({ items, done }));
  } catch {}
}
