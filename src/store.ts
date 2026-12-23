import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LEGACY_COLORS, TASK_COLORS } from './theme';

// Görev türü: 'timed' bitince kaç dakika sürdüğünü sorar, 'tap' tek dokunuşla biter.
export type TaskKind = 'timed' | 'tap';
// u: son değişiklik zamanı (ms). Cihazlar arası birleştirmede yeni olan kazanır.
// remind: "SS:DD" ise o saatte bildirim (yalnız Android uygulamasında); null/yok = hatırlatıcı yok.
// remindDays: bildirimin çalışacağı günler, ISO numaralarıyla (1=Pzt … 7=Paz), örn. "12345" = hafta içi; yoksa her gün.
// remindOnce: true ise bildirim tek seferlik (belirtilen günde bir kez), bu değerden tekrarlı değil.
// remindDate: tekrarlı değilse belirtilemeyen varsayılan "gelecek bir tane" (yani zaman hâlından değil gün hâlından); dahi bazı durumlarda gerekebilir.
// Hata alanlar (null) Firestore'a atanır; silme (null) vb. davet edilebilir.
// cat: görevin kategorisi (CATEGORIES'den biri); yoksa "Diğer" gibi sayılır.
export type Task = { id: string; name: string; kind: TaskKind; color: string; createdAt: string; cat?: string; archived?: boolean; remind?: string | null; remindDays?: string; remindOnce?: boolean | null; remindDate?: string | null; auto?: string; tek?: boolean; gunler?: string; u: number };
// gunler: görevin GÖRÜNDÜĞÜ hafta günleri ('5' = yalnız Cuma; 1 = Pazartesi … 7 = Pazar). Yoksa her gün.
// tek: TEK SEFERLİK İŞ (örn. "kargoyu al"): saati/günü geçse de kaybolmaz, yapılana kadar her gün en üstte bekler; yapıldığı günden sonra görünmez.
// auto: 'wordy' ise görev kendiliğinden işaretlenir (Wordy'de bugün 10+ kelime çalışılınca; src/sync.ts pullWordy).
export const CATEGORIES = ['Ders', 'Proje', 'Kişisel gelişim', 'Diğer'];
// Çalışma modu: telefon ve bilgisayar aynı oturumu görür (bulutta kökte `ders` alanı). u: son değişiklik, yeni olan kazanır.
// taskId: oturum bir göreve bağlı başlatıldıysa o görevin kimliği (bitince süre o görevin kaydına eklenir).
export type Ders = { on: boolean; start: number; u: number; taskId?: string };
// logs[tarih][görevId] = dakika (tek dokunuşlu görevde 0). Anahtar varsa o gün yapıldı demektir.
// u[tarih]: o günün son değişiklik zamanı. Günün kaydı silinse de u kalır (silme bilgisi buluta gitsin).
type State = { tasks: Task[]; logs: Record<string, Record<string, number>>; u: Record<string, number>; userId: string; ders?: Ders };
export type RemoteDay = { items: Record<string, number>; t: number };
export type Remote = { tasks: Task[]; days: Record<string, RemoteDay>; ders?: Ders };

const KEY = 'takvim.v1';
// Hesap kodu bir anahtar gibi kullanılır: tahmin edilemesin diye kriptografik rastgele sayı (yoksa Math.random)
const ID_HARF = 'abcdefghjkmnpqrstuvwxyz23456789';
const rastgele = (n: number): number[] => {
  const c: any = (globalThis as any).crypto;
  if (c?.getRandomValues) return Array.from(c.getRandomValues(new Uint32Array(n)) as Uint32Array, (x) => x % ID_HARF.length);
  return Array.from({ length: n }, () => Math.floor(Math.random() * ID_HARF.length));
};
const newUserId = () => 'tk-' + rastgele(12).map((i) => ID_HARF[i]).join('');

let state: State = { tasks: [], logs: {}, u: {}, userId: '' };
let loaded = false;
let rev = 0; // her değişiklikte artar; eşitleme neyin gönderilmesi gerektiğini buradan anlar
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
const set = (next: State) => {
  state = next;
  rev += 1;
  emit();
  save();
};

export async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) state = { ...state, ...JSON.parse(raw) };
  } catch {}
  // Eski kayıtları yeni alanlarla uyumlu yap (bir kez)
  const now = Date.now();
  let fixed = !state.userId;
  const tasks = state.tasks.map((t) => {
    const color = LEGACY_COLORS[t.color.toUpperCase()] ?? t.color;
    if (t.u && color === t.color) return t;
    fixed = true;
    return { ...t, color, u: t.u && color === t.color ? t.u : now };
  });
  const u = { ...(state.u ?? {}) };
  for (const k of Object.keys(state.logs)) if (!u[k]) { u[k] = now; fixed = true; }
  state = { ...state, tasks, u, userId: state.userId || newUserId() };
  if (fixed) save();
  loaded = true;
  emit();
}
export const isLoaded = () => loaded;

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => select(state),
  );
}
export const getState = () => state;
export const getRev = () => rev;

// Yerel saate göre YYYY-MM-DD
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

export function addTask(name: string, kind: TaskKind, color: string, cat: string | undefined, remind?: string | null, remindDays?: string, remindOnce?: boolean | null, remindDate?: string | null, tek?: boolean) {
  // remind alanı yoksa hiç yazılmaz: Firestore undefined değeri kabul etmez
  const t: Task = { id: Math.random().toString(36).slice(2, 10), name: name.trim(), kind, color, createdAt: dateKey(new Date()), ...(cat ? { cat } : {}), ...(remind ? { remind, remindDays: remindDays ?? '1234567', ...(remindOnce ? { remindOnce: true, remindDate } : {}) } : {}), ...(tek ? { tek: true } : {}), u: Date.now() };
  set({ ...state, tasks: [...state.tasks, t] });
}
export function updateTask(id: string, patch: Partial<Pick<Task, 'name' | 'kind' | 'color' | 'cat' | 'remind' | 'remindDays' | 'remindOnce' | 'remindDate' | 'tek'>>) {
  set({ ...state, tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...patch, u: Date.now() } : t)) });
}
// Silinen görev arşive gider: geçmiş günlerin kaydı ve takvim bozulmaz.
export function archiveTask(id: string) {
  set({ ...state, tasks: state.tasks.map((t) => (t.id === id ? { ...t, archived: true, u: Date.now() } : t)) });
}

export function setDone(date: string, taskId: string, minutes: number) {
  set({
    ...state,
    logs: { ...state.logs, [date]: { ...state.logs[date], [taskId]: Math.max(0, Math.round(minutes)) } },
    u: { ...state.u, [date]: Date.now() },
  });
}
export function setUndone(date: string, taskId: string) {
  const day = { ...state.logs[date] };
  delete day[taskId];
  const logs = { ...state.logs };
  if (Object.keys(day).length) logs[date] = day;
  else delete logs[date];
  set({ ...state, logs, u: { ...state.u, [date]: Date.now() } });
}

// Kategorinin süre görevi: yoksa "süreli" görev açılır, o günün kaydına dakika EKLENİR (üzerine yazılmaz).
export function addCategoryMinutes(date: string, cat: string, minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  if (!m) return;
  let task = state.tasks.find((t) => !t.archived && t.kind === 'timed' && t.name === cat);
  let tasks = state.tasks;
  const now = Date.now();
  if (!task) {
    const used = state.tasks.filter((t) => !t.archived).length;
    task = { id: Math.random().toString(36).slice(2, 10), name: cat, kind: 'timed', color: TASK_COLORS[used % TASK_COLORS.length], createdAt: date, cat, u: now };
    tasks = [...tasks, task];
  }
  const id = task.id;
  set({
    ...state,
    tasks,
    logs: { ...state.logs, [date]: { ...state.logs[date], [id]: (state.logs[date]?.[id] ?? 0) + m } },
    u: { ...state.u, [date]: now },
  });
}

// Belirli göreve o günün kaydına dakika EKLER (üzerine yazmaz).
export function addTaskMinutes(date: string, taskId: string, minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  if (!m || !state.tasks.some((t) => t.id === taskId)) return;
  set({
    ...state,
    logs: { ...state.logs, [date]: { ...state.logs[date], [taskId]: (state.logs[date]?.[taskId] ?? 0) + m } },
    u: { ...state.u, [date]: Date.now() },
  });
}

// Çalışma modu oturumu. Bitirirken süre kategorilere paylaştırılıp günün kaydına eklenir.
// taskId verilirse oturum o göreve bağlıdır; parçada taskId varsa süre o göreve, yoksa kategori görevine gider.
export function startDers(taskId?: string) {
  set({ ...state, ders: { on: true, start: Date.now(), u: Date.now(), ...(taskId ? { taskId } : {}) } });
}
export function finishDers(parts: { cat: string; minutes: number; taskId?: string }[]) {
  const d = state.ders;
  if (!d?.on) return;
  const today = dateKey(new Date());
  for (const p of parts) {
    if (p.taskId) addTaskMinutes(today, p.taskId, p.minutes);
    else addCategoryMinutes(today, p.cat, p.minutes);
  }
  set({ ...state, ders: { on: false, start: d.start, u: Date.now() } });
}
export function cancelDers() {
  const d = state.ders;
  if (d?.on) set({ ...state, ders: { on: false, start: d.start, u: Date.now() } });
}

// Tek seferlik hatırlatıcının günü geçtiyse hatırlatıcıyı kapat (bir daha çalmasın).
// Görev silinmez; yalnız 🔔 kalkar.
export function clearPastOnceReminders() {
  const today = dateKey(new Date());
  const gecmis = state.tasks.filter((t) => t.remind && t.remindOnce && t.remindDate && t.remindDate < today);
  if (!gecmis.length) return;
  const ids = new Set(gecmis.map((t) => t.id));
  set({
    ...state,
    tasks: state.tasks.map((t) => (ids.has(t.id) ? { ...t, remind: null, remindOnce: null, remindDate: null, u: Date.now() } : t)),
  });
}

// Buluttaki kayıtla birleştirir: görevlerde ve günlerde son değiştirilen kazanır.
// newId verilirse bu cihaz o hesaba geçer (başka cihazdan bağlanma).
// Tek seferlik iş sel gününden ÖNCE yapıldıysa artık görünmez
export const tekBitti = (t: Task, sel: string, logs: State['logs']) =>
  !!t.tek && Object.keys(logs).some((d) => d < sel && logs[d]?.[t.id] !== undefined);
// Seçili günde görünen görevler (arşivlenmemiş, o güne kadar açılmış, tek seferlikse henüz yapılmamış; o gün kaydı olan her zaman)
export const haftaGunu = (sel: string) => String(((parseKey(sel).getDay() + 6) % 7) + 1);
export const gunGorevleri = (tasks: Task[], sel: string, logs: State['logs']) => {
  const day = logs[sel] ?? {};
  const hg = haftaGunu(sel);
  return tasks.filter((t) => (!t.archived && t.createdAt <= sel && !tekBitti(t, sel, logs) && (!t.gunler || t.gunler.includes(hg))) || t.id in day);
};
// Bugün bekleyen tek seferlik işler (en eskisi önce)
export const bekleyenIsler = (tasks: Task[], today: string, logs: State['logs']) =>
  gunGorevleri(tasks, today, logs).filter((t) => t.tek && !(t.id in (logs[today] ?? {}))).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export function mergeRemote(r: Remote, newId?: string) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  for (const t of r.tasks) {
    const mine = byId.get(t.id);
    if (!mine || (t.u ?? 0) > (mine.u ?? 0)) byId.set(t.id, t);
  }
  const logs = { ...state.logs };
  const u = { ...state.u };
  for (const [date, d] of Object.entries(r.days)) {
    if (d.t > (u[date] ?? 0)) {
      if (Object.keys(d.items).length) logs[date] = d.items;
      else delete logs[date];
      u[date] = d.t;
    }
  }
  const ders = r.ders && r.ders.u > (state.ders?.u ?? 0) ? r.ders : state.ders;
  set({ ...state, tasks: [...byId.values()], logs, u, ders, userId: newId ?? state.userId });
}

export const dayMinutes = (logs: State['logs'], date: string) =>
  Object.values(logs[date] ?? {}).reduce((a, b) => a + b, 0);
export const fmtMinutes = (m: number) => {
  if (m < 60) return `${m} dk`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} sa ${r} dk` : `${h} sa`;
};
