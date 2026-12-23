import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GRADIENT, colors, lift } from './theme';
import { CATEGORIES, Task, cancelDers, finishDers, fmtMinutes, startDers, useStore } from './store';
import { useDersOzet } from './sync';
import { Btn, Sheet } from './Modals';

// Görevlerin kategoriye göre dakikası (kategorisi olmayan "Diğer" sayılır)
export function catTotals(tasks: Task[], day: Record<string, number>) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out = new Map<string, number>();
  for (const [id, m] of Object.entries(day)) {
    const t = byId.get(id);
    if (!t || t.kind !== 'timed' || m <= 0) continue;
    const c = t.cat && CATEGORIES.includes(t.cat) ? t.cat : 'Diğer';
    out.set(c, (out.get(c) ?? 0) + m);
  }
  return CATEGORIES.filter((c) => out.has(c)).map((c) => ({ cat: c, minutes: out.get(c)! }));
}

// Bir günün kategori çubukları (Ders, Proje...). Çubuk, en uzun kategoriye göre ölçeklenir.
export function CategoryBars({ items }: { items: { cat: string; minutes: number }[] }) {
  if (!items.length) return null;
  const max = Math.max(...items.map((i) => i.minutes));
  return (
    <View style={{ width: '100%', gap: 8, marginTop: 6 }}>
      {items.map((i) => (
        <View key={i.cat} style={{ gap: 4 }}>
          <View style={s.catRow}>
            <Text style={s.catName}>{i.cat}</Text>
            <Text style={s.catName}>{fmtMinutes(i.minutes)}</Text>
          </View>
          <View style={s.track}>
            <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(4, (i.minutes / max) * 100)}%`, height: '100%', borderRadius: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
};

export function DersCard() {
  const ders = useStore((st) => st.ders);
  const ozet = useDersOzet();
  const on = !!ders?.on;
  const [now, setNow] = useState(Date.now());
  const [finishing, setFinishing] = useState(false);
  const [starting, setStarting] = useState(false);
  const task = useStore((st) => (st.ders?.taskId ? st.tasks.find((t) => t.id === st.ders!.taskId) : undefined));
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  const elapsed = on ? now - ders!.start : 0;
  // Özet 14 saatten eskiyse gösterilmez
  const showOzet = ozet && ozet.lines.length > 0 && Date.now() - ozet.t < 14 * 3600 * 1000;

  return (
    <View style={[s.card, lift]}>
      <View style={s.top}>
        <Text style={s.title}>Çalışma modu</Text>
        {on && <Text style={s.clock}>{clock(elapsed)}</Text>}
      </View>
      {on ? (
        <Text style={s.sub}>Çalışma sürüyor. Bitirince süreyi Ders, Proje gibi kategorilere paylaştırırsın.</Text>
      ) : (
        <Text style={s.sub}>Başlatınca bilgisayar günün mesaj özetini hazırlar; bitirince süre kategorilere yazılır.</Text>
      )}
      {showOzet && (
        <View style={s.ozet}>
          <Text style={s.ozetTitle}>Günün özeti</Text>
          {ozet!.lines.slice(0, 12).map((l, i) => <Text key={i} style={s.ozetLine}>• {l}</Text>)}
        </View>
      )}
      {on && task && <Text style={s.taskName}>Görev: {task.name}</Text>}
      {on ? <Btn label="Bitir" onPress={() => setFinishing(true)} /> : <Btn label="Başlat" onPress={() => setStarting(true)} />}
      <StartModal visible={starting} onClose={() => setStarting(false)} />
      <FinishModal visible={finishing} minutes={Math.round(elapsed / 60000)} start={ders?.start ?? now} task={task} onClose={() => setFinishing(false)} />
    </View>
  );
}

// Başlatırken süreli görevlerden biri seçilir; süre bitince o görevin kaydına eklenir.
function StartModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const tasks = useStore((st) => st.tasks);
  const list = tasks.filter((t) => !t.archived && t.kind === 'timed');
  const go = (id?: string) => { startDers(id); onClose(); };
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.fTitle}>Ne üzerinde çalışacaksın?</Text>
      <View style={s.catList}>
        {list.map((t) => (
          <Pressable key={t.id} onPress={() => go(t.id)} style={s.catItem}>
            <View style={[s.dot, { backgroundColor: t.color }]} />
            <Text style={s.catItemText}>{t.name}</Text>
          </Pressable>
        ))}
      </View>
      {list.length === 0 && <Text style={s.sub}>Süreli görev yok. Görevsiz başlayabilirsin.</Text>}
      <Btn label="Görevsiz başla" kind="ghost" onPress={() => go()} />
      <Btn label="Vazgeç" kind="ghost" onPress={onClose} />
    </Sheet>
  );
}

// Çalışma süresini zaman çizelgesi üzerinde bölümlere ayırma penceresi.
// Başta tek bölüm var: kategoriye dokunmak yeter. İş değiştiyse "Bölüm ekle" ile bölünür, kesim saati ± ile ayarlanır.
const CAT_COLORS = ['#7c5cff', '#ff8a3d', '#2fb67c', '#8a94a6'];
const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
function FinishModal({ visible, minutes, start, task, onClose }: { visible: boolean; minutes: number; start: number; task?: Task; onClose: () => void }) {
  const [cuts, setCuts] = useState<number[]>([]); // bölüm sınırları (dk, başlangıçtan)
  const [cats, setCats] = useState<(string | null)[]>([null]);
  // Göreve bağlı oturumda kategori görevin kategorisinden hazır gelir; o kategorideki bölümler göreve yazılır
  const taskCat = task ? (task.cat && CATEGORIES.includes(task.cat) ? task.cat : 'Diğer') : null;
  useEffect(() => {
    if (visible) { setCuts([]); setCats([taskCat]); }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const edges = [0, ...cuts, minutes];
  const segs = cats.map((c, i) => ({ cat: c, from: edges[i], to: edges[i + 1] }));
  const ready = cats.every((c) => c !== null);
  const split = () => {
    const last = edges[edges.length - 2];
    const mid = Math.round((last + minutes) / 2 / 5) * 5;
    if (minutes - last < 10) return;
    setCuts((c) => [...c, Math.min(Math.max(mid, last + 5), minutes - 5)]);
    setCats((c) => [...c, c[c.length - 1]]);
  };
  const merge = () => { setCuts((c) => c.slice(0, -1)); setCats((c) => c.slice(0, -1)); };
  const nudge = (i: number, d: number) =>
    setCuts((c) => c.map((v, j) => (j === i ? Math.min(Math.max(v + d, edges[i] + 5), edges[i + 2] - 5) : v)));
  const colorOf = (c: string | null) => (c ? CAT_COLORS[CATEGORIES.indexOf(c) % CAT_COLORS.length] : colors.surface);
  const save = () => {
    const sum = new Map<string, number>();
    segs.forEach((g) => sum.set(g.cat!, (sum.get(g.cat!) ?? 0) + g.to - g.from));
    finishDers([...sum].map(([cat, m]) => ({ cat, minutes: m, ...(task && cat === taskCat ? { taskId: task.id } : {}) })).filter((p) => p.minutes > 0));
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.fTitle}>Çalışma modunu bitir</Text>
      <Text style={s.sub}>{hhmm(start)} – {hhmm(start + minutes * 60000)} · {fmtMinutes(minutes)}</Text>
      <View style={s.tl}>
        {segs.map((g, i) => (
          <View key={i} style={{ flex: Math.max(g.to - g.from, 1), backgroundColor: colorOf(g.cat), marginLeft: i ? 2 : 0 }} />
        ))}
      </View>
      {segs.map((g, i) => (
        <View key={i} style={s.seg}>
          <Text style={s.fName}>{hhmm(start + g.from * 60000)} – {hhmm(start + g.to * 60000)} · {fmtMinutes(g.to - g.from)}</Text>
          <View style={s.catList}>
            {CATEGORIES.map((c) => {
              const on = g.cat === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => setCats((a) => a.map((x, j) => (j === i ? c : x)))}
                  style={[s.catItem, on && { backgroundColor: colorOf(c), borderColor: colorOf(c) }]}
                >
                  <View style={[s.dot, { backgroundColor: on ? '#fff' : colorOf(c) }]} />
                  <Text style={[s.catItemText, on && { color: '#fff' }]}>{c}</Text>
                  {on && <Text style={[s.catItemText, { color: '#fff' }]}>✓</Text>}
                </Pressable>
              );
            })}
          </View>
          {i < cuts.length && (
            <View style={s.cut}>
              <Text style={s.cutLabel}>İşi değiştirdiğin saat</Text>
              <View style={s.cutBtns}>
                {[15, 5].map((d) => (
                  <Pressable key={d} onPress={() => nudge(i, d)} style={[s.pill, { backgroundColor: colors.accent }]}>
                    <Text style={s.pillText}>+{d} dk</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.cutTime}>{hhmm(start + cuts[i] * 60000)}</Text>
              <View style={s.cutBtns}>
                {[5, 15].map((d) => (
                  <Pressable key={d} onPress={() => nudge(i, -d)} style={[s.pill, { backgroundColor: colors.card }]}>
                    <Text style={[s.pillText, { color: colors.accent }]}>−{d} dk</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      ))}
      <View style={s.cutRow}>
        <Btn label="＋ Bölüm ekle" kind="ghost" onPress={split} />
        {cuts.length > 0 && <Btn label="Son bölümü sil" kind="ghost" onPress={merge} />}
      </View>
      {!ready && <Text style={s.sub}>Her bölüm için bir kategori seç.</Text>}
      <Btn label="Kaydet ve bitir" onPress={() => ready && save()} />
      <Btn label="Kaydetmeden bitir" kind="ghost" onPress={() => { cancelDers(); onClose(); }} />
      <Btn label="Kapat (çalışma sürsün)" kind="ghost" onPress={onClose} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  clock: { fontSize: 22, fontWeight: '800', color: colors.accent2, letterSpacing: 0.5 },
  sub: { fontSize: 13, color: colors.textSoft, lineHeight: 19 },
  taskName: { fontSize: 15, fontWeight: '800', color: colors.accent },
  ozet: { backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 14, padding: 12, gap: 4 },
  ozetTitle: { fontSize: 14, fontWeight: '800', color: colors.accent },
  ozetLine: { fontSize: 13, color: colors.text, lineHeight: 19 },
  catRow: { flexDirection: 'row', justifyContent: 'space-between' },
  catName: { fontSize: 14, fontWeight: '800', color: colors.text },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surface, overflow: 'hidden' },
  fTitle: { fontSize: 22, fontWeight: '900', color: colors.text },
  fRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fName: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text },
  fVal: { minWidth: 70, textAlign: 'center', fontSize: 15, fontWeight: '800', color: colors.text },
  tl: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: colors.surface },
  seg: { gap: 8, backgroundColor: colors.surface, borderRadius: 14, padding: 10 },
  catList: { gap: 8 },
  catItem: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', paddingVertical: 13, paddingHorizontal: 14 },
  catItemText: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text },
  dot: { width: 12, height: 12, borderRadius: 6 },
  cut: { alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 10 },
  cutLabel: { fontSize: 13, fontWeight: '700', color: colors.textSoft },
  cutBtns: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  cutTime: { fontSize: 34, fontWeight: '900', color: colors.text, letterSpacing: 1 },
  pill: { flex: 1, alignItems: 'center', borderRadius: 14, paddingVertical: 11 },
  pillText: { fontSize: 15, fontWeight: '900', color: '#fff' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: colors.card, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  chipText: { fontSize: 14, fontWeight: '800', color: colors.text },
  cutRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  stepBtn: { backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  stepText: { fontSize: 15, fontWeight: '900', color: colors.accent },
});
