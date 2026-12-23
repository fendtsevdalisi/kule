import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, getDoc, getDocs, setDoc, updateDoc, collection } from 'firebase/firestore';
import { firebaseConfig, syncEnabled } from './firebaseConfig';
import { BG_KEY, TEMA, TEMA_KEY, TemaKayit } from './theme';
import { Ders, Remote, RemoteDay, Task, dateKey, getRev, getState, mergeRemote, setDone, updateTask } from './store';

// Yerel öncelikli: veri önce telefonda durur, bulut yedektir. Eşitleme idempotenttir (aynı belgenin üzerine yazar);
// başarısız olursa hiçbir şey kaybolmaz, sonraki denemede tekrar gönderilir.
// Birleştirme: görev ve günlerde son değiştirilen kazanır (store.mergeRemote).

export type SyncStatus = { state: 'idle' | 'syncing' | 'ok' | 'error' | 'off'; at: number };
let status: SyncStatus = { state: syncEnabled ? 'idle' : 'off', at: 0 };
const listeners = new Set<() => void>();
const setStatus = (s: SyncStatus) => {
  status = s;
  listeners.forEach((l) => l());
};
export const useSyncStatus = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
  );

// Gmail/WhatsApp özetinden gelen "önemli" maddeler: sunucu yazar, uygulama yalnız okur ve 'done' işaretler.
// asil: kartın çıkarıldığı ASIL mesaj(lar) — karta basınca açılır (15.11). link: Gmail'de o e-posta; ekler: dosya adları.
export type Asil = { tip: string; kim?: string; konu?: string; metin?: string; tarih?: string; link?: string; ekler?: string[] };
export type Important = { id: string; title: string; detail?: string; date: string; source?: string; done?: boolean; asil?: Asil[] };
let important: Important[] = [];
export const useImportant = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => important,
  );
const setImportant = (list: Important[]) => {
  important = list;
  listeners.forEach((l) => l());
};

// Çalışma modu başlarken bilgisayarın hazırladığı gün özeti (kökte `dersOzet` alanı): sunucu yazar, uygulama yalnız okur.
export type DersOzet = { t: number; lines: string[] };
let dersOzet: DersOzet | null = null;
export const useDersOzet = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => dersOzet,
  );
const setDersOzet = (o: DersOzet | null) => {
  if (JSON.stringify(o) === JSON.stringify(dersOzet)) return;
  dersOzet = o;
  listeners.forEach((l) => l());
};

// Günün planı (kökte `plan` alanı): bilgisayar yazar (scripts/plan.py), uygulama yalnız okur.
// Trende/internetsizken de görünsün diye son hali telefonda saklanır.
export type PlanBlock = { s: string; e: string; t: string; k: string; n?: string };
export type Plan = { u: number; days: Record<string, PlanBlock[]> };
const PLAN_KEY = 'takvim.plan';
let plan: Plan | null = null;
export const usePlan = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => plan,
  );
const setPlan = (p: Plan | null, store = true) => {
  if (!p || !p.days || p.u === plan?.u) return;
  plan = p;
  listeners.forEach((l) => l());
  if (store) AsyncStorage.setItem(PLAN_KEY, JSON.stringify(p)).catch(() => {});
};
AsyncStorage.getItem(PLAN_KEY)
  .then((raw) => { if (raw && !plan) setPlan(JSON.parse(raw), false); })
  .catch(() => {});

// Etkinlik biletleri (kökte `biletler` alanı): bilgisayar yazar (scripts/bilet.py), uygulama yalnız okur.
// Kapıda internet olmayabilir: son hali telefonda saklanır. m = QR matrisi (satırlar '/' ile ayrılmış 0/1).
export type Bilet = { id: string; ad: string; tarih: string; bitis?: string; s: string; e?: string; yer?: string; durum?: string; kod?: string; qr?: string; m?: string; getir?: string[]; akis?: string[]; not?: string; link?: string; harita?: string };
const BILET_KEY = 'takvim.biletler';
let biletler: Bilet[] = [];
let biletU = 0;
export const useBiletler = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => biletler,
  );
const setBiletler = (b: { u: number; list: Bilet[] } | null | undefined, store = true) => {
  if (!b || !Array.isArray(b.list) || b.u === biletU) return;
  biletU = b.u;
  biletler = b.list;
  listeners.forEach((l) => l());
  if (store) AsyncStorage.setItem(BILET_KEY, JSON.stringify(b)).catch(() => {});
};
AsyncStorage.getItem(BILET_KEY)
  .then((raw) => { if (raw && !biletU) setBiletler(JSON.parse(raw), false); })
  .catch(() => {});

// Borç / ödeme takvimi / burslar (kökte `finans` = {u, json}): bilgisayar yazar (scripts/finans.py), uygulama yalnız okur.
export type FinansKart = { id: string; banka: string; kart: string; renk?: string; guncel: number; ekstreKalan: number; limit: number; kullanilabilir: number; kesim: string; sonOdeme: string; ekstre: number; asgari: number; tahmini?: boolean; gelecek: number; gelecekTahmini?: boolean; not?: string };
export type FinansAkis = { tarih: string; tur: 'giris' | 'odeme'; ad: string; tutar: number; tam?: number; tahmini?: boolean };
export type FinansBurs = { ad: string; tutar: number; gun: string; kesin?: boolean; not?: string };
export type Finans = { guncelleme: string; kaynak?: string; hesaplar: { banka: string; bakiye: number }[]; kartlar: FinansKart[]; burslar: FinansBurs[]; akis: FinansAkis[]; notlar?: string[] };
const FINANS_KEY = 'takvim.finans';
let finans: Finans | null = null;
let finansU = 0;
export const useFinans = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => finans,
  );
const setFinans = (f: { u: number; json: string } | null | undefined, store = true) => {
  if (!f || typeof f.json !== 'string' || f.u === finansU) return;
  try {
    finans = JSON.parse(f.json);
  } catch {
    return;
  }
  finansU = f.u;
  listeners.forEach((l) => l());
  if (store) AsyncStorage.setItem(FINANS_KEY, JSON.stringify(f)).catch(() => {});
};
AsyncStorage.getItem(FINANS_KEY)
  .then((raw) => { if (raw && !finansU) setFinans(JSON.parse(raw), false); })
  .catch(() => {});

// Bilgisayar ve telefon kullanım özeti (kökte `kullanimPc` / `kullanimTel`, anahtar "dYYYYMMDD"): yazanlar scripts/pc_kullanim.py ve telefon uygulaması.
export type KullanimGun = { t: number; toplam: number; kat: Record<string, number>; top: { a: string; m: number; k: string }[] };
export type Kullanim = { pc: Record<string, KullanimGun>; tel: Record<string, KullanimGun> };
const KUL_KEY = 'takvim.kullanim';
let kullanim: Kullanim | null = null;
export const useKullanim = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => kullanim,
  );
const setKullanim = (k: Kullanim | null, store = true) => {
  if (!k || JSON.stringify(k) === JSON.stringify(kullanim)) return;
  kullanim = k;
  listeners.forEach((l) => l());
  if (store) AsyncStorage.setItem(KUL_KEY, JSON.stringify(k)).catch(() => {});
};
AsyncStorage.getItem(KUL_KEY)
  .then((raw) => { if (raw && !kullanim) setKullanim(JSON.parse(raw), false); })
  .catch(() => {});
const readKullanim = (d: Record<string, any>) => {
  if (d.kullanimPc || d.kullanimTel) setKullanim({ pc: d.kullanimPc ?? {}, tel: d.kullanimTel ?? {} });
};

// Wordy bağlantısı: kökteki `wordyKod` (Wordy öğrenci kodu) varsa bugün çalışılan kelime sayısı okunur;
// `auto: 'wordy'` görevi 10 kelimeye ulaşınca kendiliğinden işaretlenir. Wordy'ye yazılmaz, yalnız okunur.
export const WORDY_HEDEF = 10;
export type WordyBilgi = { studied: number; sec: number; at: number };
let wordyKod = '';
let wordy: WordyBilgi | null = null;
export const useWordy = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => wordy,
  );

const db = () => getFirestore(getApps()[0] ?? initializeApp(firebaseConfig));

// Tema (kökte `tema` {id, bg, blur, u}): başka cihazda daha yeni seçilmişse bu cihaz da geçer ve sayfa yenilenir.
// Yalnız tema resmi değiştiyse bu cihazda yüklenmiş resim bırakılır (yeni seçilen görünsün).
function readTema(d: Record<string, any>) {
  const t = d.tema as TemaKayit | undefined;
  if (!t || !t.u || t.u <= (TEMA.u ?? 0)) return;
  try {
    localStorage.setItem(TEMA_KEY, JSON.stringify({ id: t.id, bg: t.bg ?? null, ...(t.blur !== undefined ? { blur: t.blur } : {}), u: t.u }));
    if ((t.bg ?? null) !== (TEMA.bg ?? null) && t.bg) localStorage.removeItem(BG_KEY);
    if (typeof location !== 'undefined') location.reload();
  } catch {}
}
export async function saveTemaRemote(t: TemaKayit): Promise<void> {
  if (!syncEnabled) return;
  await setDoc(doc(db(), 'takvim', getState().userId), { tema: { id: t.id, bg: t.bg ?? null, blur: t.blur ?? null, u: t.u } }, { merge: true });
}

async function pullWordy(): Promise<void> {
  if (!wordyKod) return;
  const stu = await getDoc(doc(db(), 'students', wordyKod));
  if (!stu.exists()) return;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  let studied = 0;
  for (const w of Object.values((stu.data().words ?? {}) as Record<string, { last?: number }>)) if ((w.last ?? 0) >= start.getTime()) studied += 1;
  const day = await getDoc(doc(db(), 'students', wordyKod, 'days', dateKey(new Date())));
  wordy = { studied, sec: day.exists() ? day.data().sec ?? 0 : 0, at: Date.now() };
  listeners.forEach((l) => l());
  let task = getState().tasks.find((t) => t.auto === 'wordy' && !t.archived);
  if (!task) return;
  // Wordy'de geçen süre görünsün: görev süreli olur (eski "tek dokunuş" görevler bir kez dönüştürülür)
  if (task.kind !== 'timed') {
    updateTask(task.id, { kind: 'timed' });
    task = getState().tasks.find((t) => t.id === task!.id)!;
  }
  const today = dateKey(new Date());
  const min = Math.round(wordy.sec / 60);
  const cur = getState().logs[today]?.[task.id];
  // Süre her güncellemede Wordy'deki toplama eşitlenir; 10 kelimeye ulaşılmış ama süre <1 dk ise de görev işaretlenir
  if (min >= 1 ? cur !== min : studied >= WORDY_HEDEF && cur === undefined) setDone(today, task.id, Math.max(1, min));
}

// Rota (test uygulaması) bağlantısı: kökteki `testKod` varsa Rota'da geçen süre derse göre `auto: 'test:<ders>'`
// görevlerinin günlük kaydına yazılır. Rota'ya yazılmaz, yalnız okunur.
// 15.11: Rota artık her gün için testler/{kod}/days/{tarih}.c.{cihaz}.ders.{ders} = saniye yazar (yarım kalan koç
// dersleri ve test dışı ekranlar dahil, her cihaz ayrı). Eskiden yalnız BİTEN testin süresi okunuyordu → yarım
// kalan çalışma Kule'ye hiç geçmiyordu, fizik/BBG'nin görevi de yoktu. Görevi olmayan ders 'genel'e yazılır.
// Kayıt yalnız büyüyebilir (en büyük değer kalır): aynı göreve elle/sayaçla yazılan süre silinmesin.
let testKod = '';
const DERS_ESLE: Record<string, string> = { diger: 'genel' };
async function pullTest(): Promise<void> {
  if (!testKod) return;
  const bugun = new Date();
  const dun = new Date(bugun.getTime() - 86400000);
  for (const gun of [dateKey(dun), dateKey(bugun)]) {
    const snap = await getDoc(doc(db(), 'testler', testKod, 'days', gun));
    const v = snap.exists() ? snap.data() : null;
    const sec: Record<string, number> = {};
    if (v?.c) {
      for (const cihaz of Object.values(v.c as Record<string, { ders?: Record<string, number>; sec?: number }>)) {
        const ders = cihaz.ders ?? {};
        let toplam = 0;
        for (const [d, n] of Object.entries(ders)) {
          sec[d] = (sec[d] ?? 0) + (n ?? 0);
          toplam += n ?? 0;
        }
        // güncellemeden önce sayılan (derssiz) süre
        const kalan = (cihaz.sec ?? 0) - toplam;
        if (kalan > 30) sec.genel = (sec.genel ?? 0) + kalan;
      }
    } else if (gun === dateKey(bugun)) {
      // eski Rota sürümü: yalnız bugün biten testler
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      (await getDocs(collection(db(), 'testler', testKod, 'odevSonuc'))).forEach((x) => {
        const r = x.data();
        if (r.subject && (r.t ?? 0) >= start.getTime()) sec[r.subject] = (sec[r.subject] ?? 0) + (r.sec ?? 0);
      });
    }
    const gorev: Record<string, number> = {};
    for (const [ders, s] of Object.entries(sec)) {
      const ad = DERS_ESLE[ders] ?? ders;
      const var_ = getState().tasks.some((t) => t.auto === `test:${ad}` && !t.archived);
      const hedef = var_ ? ad : 'genel';
      gorev[hedef] = (gorev[hedef] ?? 0) + s;
    }
    for (const [ders, s] of Object.entries(gorev)) {
      if (s < 30) continue;
      const task = getState().tasks.find((t) => t.auto === `test:${ders}` && !t.archived);
      if (!task) continue;
      if (task.kind !== 'timed') updateTask(task.id, { kind: 'timed' });
      const min = Math.max(1, Math.round(s / 60));
      const cur = getState().logs[gun]?.[task.id];
      if (cur === undefined || min > cur) setDone(gun, task.id, min);
    }
  }
}

async function pullImportant(): Promise<void> {
  const out: Important[] = [];
  (await getDocs(collection(db(), 'takvim', getState().userId, 'onemli'))).forEach((x) => {
    const v = x.data();
    out.push({ id: x.id, title: v.title ?? '', detail: v.detail, date: v.date ?? '', source: v.source, done: !!v.done, asil: Array.isArray(v.asil) ? v.asil : undefined });
  });
  setImportant(out);
}

export async function toggleImportant(id: string): Promise<void> {
  const cur = important.find((i) => i.id === id);
  if (!cur) return;
  const done = !cur.done;
  setImportant(important.map((i) => (i.id === id ? { ...i, done } : i)));
  try {
    await updateDoc(doc(db(), 'takvim', getState().userId, 'onemli', id), { done });
  } catch {
    setImportant(important.map((i) => (i.id === id ? { ...i, done: !done } : i)));
  }
}
let running = false;
let sentRev = -1;
let remoteTasksJson = ''; // buluttaki görev listesinin son bilinen hali
let remoteDersU = 0; // buluttaki çalışma modu durumunun son bilinen zamanı
const pushedDay = new Map<string, number>(); // gün -> buluta yazılan son u

async function fetchRemote(id: string): Promise<Remote | null> {
  const snap = await getDoc(doc(db(), 'takvim', id));
  if (!snap.exists()) return null;
  const tasks: Task[] = snap.data().tasks ?? [];
  const days: Record<string, RemoteDay> = {};
  (await getDocs(collection(db(), 'takvim', id, 'days'))).forEach((x) => {
    const v = x.data();
    days[x.id] = { items: v.items ?? {}, t: v.t ?? 0 };
  });
  const ders: Ders | undefined = snap.data().ders;
  const oz = snap.data().dersOzet;
  setDersOzet(oz && Array.isArray(oz.lines) ? { t: oz.t ?? 0, lines: oz.lines } : null);
  setPlan(snap.data().plan ?? null);
  setBiletler(snap.data().biletler);
  setFinans(snap.data().finans);
  readKullanim(snap.data());
  readTema(snap.data());
  wordyKod = snap.data().wordyKod ?? '';
  testKod = snap.data().testKod ?? '';
  return { tasks, days, ders };
}

function adopt(r: Remote) {
  remoteTasksJson = JSON.stringify(r.tasks);
  remoteDersU = r.ders?.u ?? 0;
  for (const [k, d] of Object.entries(r.days)) pushedDay.set(k, d.t);
}

export async function pullNow(): Promise<void> {
  if (!syncEnabled) return;
  const r = await fetchRemote(getState().userId);
  if (r) {
    adopt(r);
    mergeRemote(r);
  }
}

// Hafif sorgu: yalnız kök belge (çalışma modu + özet). Bilgisayardan gelen başlat/bitir değişikliği birkaç saniyede görünür.
export async function pullDers(): Promise<void> {
  if (!syncEnabled || running) return;
  const id = getState().userId;
  const snap = await getDoc(doc(db(), 'takvim', id));
  if (!snap.exists()) return;
  const d = snap.data();
  const oz = d.dersOzet;
  setDersOzet(oz && Array.isArray(oz.lines) ? { t: oz.t ?? 0, lines: oz.lines } : null);
  setPlan(d.plan ?? null);
  setBiletler(d.biletler);
  setFinans(d.finans);
  readKullanim(d);
  readTema(d);
  const r: Ders | undefined = d.ders;
  if (r && r.u > (getState().ders?.u ?? 0)) {
    remoteDersU = r.u;
    // Çalışma modu bitmişse bilgisayar günün kaydını da yazmış olabilir: tam eşitleme
    await pullNow();
  }
}

export async function pushNow(): Promise<void> {
  const s = getState();
  const rev = getRev();
  const tasksJson = JSON.stringify(s.tasks);
  // merge: kökteki `ders`/`dersOzet` gibi başka yazarların alanları silinmesin
  if (tasksJson !== remoteTasksJson) {
    await setDoc(doc(db(), 'takvim', s.userId), { tasks: s.tasks, updatedAt: Date.now() }, { merge: true });
    remoteTasksJson = tasksJson;
  }
  if (s.ders && s.ders.u > remoteDersU) {
    await setDoc(doc(db(), 'takvim', s.userId), { ders: s.ders }, { merge: true });
    remoteDersU = s.ders.u;
  }
  for (const [date, t] of Object.entries(s.u)) {
    if ((pushedDay.get(date) ?? 0) >= t) continue;
    await setDoc(doc(db(), 'takvim', s.userId, 'days', date), { items: s.logs[date] ?? {}, t });
    pushedDay.set(date, t);
  }
  sentRev = rev;
}

export async function syncNow(): Promise<boolean> {
  if (!syncEnabled || running) return false;
  running = true;
  setStatus({ state: 'syncing', at: status.at });
  try {
    await pullNow();
    await pushNow();
    await pullImportant().catch(() => {}); // kurallar/özet yoksa eşitleme hatası sayılmaz
    await pullWordy().catch(() => {});
    await pullTest().catch(() => {});
    setStatus({ state: 'ok', at: Date.now() });
    return true;
  } catch {
    setStatus({ state: 'error', at: status.at });
    return false;
  } finally {
    running = false;
  }
}

// Başka cihazdaki hesaba bağlanır: iki taraf birleşir, bu cihaz o hesabın koduyla çalışır.
export async function linkAccount(code: string): Promise<'ok' | 'notfound' | 'error'> {
  const id = code.trim().toLowerCase();
  if (!id) return 'notfound';
  if (id === getState().userId) return 'ok';
  try {
    const r = await fetchRemote(id);
    if (!r) return 'notfound';
    pushedDay.clear();
    adopt(r);
    mergeRemote(r, id);
    await pushNow();
    setStatus({ state: 'ok', at: Date.now() });
    return 'ok';
  } catch {
    return 'error';
  }
}

export function startAutoSync() {
  // Önce buluttakini çek, sonra gönder: aksi halde diğer cihazın kayıtları ezilebilir
  syncNow();
  const timer = setInterval(() => {
    if (getRev() !== sentRev) syncNow();
  }, 5000);
  const slow = setInterval(syncNow, 120000);
  const fast = setInterval(() => { pullDers().catch(() => {}); }, 8000);
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'active') syncNow();
    else if (getRev() !== sentRev) syncNow();
  });
  return () => {
    clearInterval(timer);
    clearInterval(slow);
    clearInterval(fast);
    sub.remove();
  };
}
