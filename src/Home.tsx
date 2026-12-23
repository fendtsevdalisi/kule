import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { GRADIENT, HEAT, colors, lift, onBg, onBgSoft } from './theme';
import { WORDY_HEDEF, useWordy } from './sync';
import { Task, addDays, dateKey, dayMinutes, fmtMinutes, gunGorevleri, parseKey, setDone, setUndone, startDers, useStore } from './store';
import { IsoCity, Seg } from './Iso';
import { MinutesModal } from './Modals';
import { IconCheck, IconFlame, IconPlus } from './Icons';
import { CategoryBars, DersCard, catTotals } from './Ders';
import { PlanCard } from './Plan';
import { TodayTasks } from './TaskList';
import { KullanimCard } from './Kullanim';

const CELL = 16;
const GAP = 4;
const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const WEEKDAY_ROWS = ['Pzt', '', 'Çar', '', 'Cum', '', ''];
const EMPTY_TOWER: Seg[] = [{ color: '#7FBF9F', minutes: 38, opacity: 0.22 }, { color: '#8BB6D2', minutes: 38, opacity: 0.2 }, { color: '#A8D5BF', minutes: 38, opacity: 0.22 }];

const dayName = (k: string) => DAYS[parseKey(k).getDay()];
const dayLabel = (k: string) => {
  const d = parseKey(k);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

// Dakikaya göre ısı seviyesi; yalnız tek dokunuşlu görev yapıldıysa en az 1
function level(minutes: number, any: boolean) {
  if (!any) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

export function HomeScreen({ onAdd, wide = false }: { onAdd: () => void; wide?: boolean }) {
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  const wordy = useWordy();
  const dersOn = useStore((st) => !!st.ders?.on);
  const today = dateKey(new Date());
  const [sel, setSel] = useState(today);
  const [asking, setAsking] = useState<Task | null>(null);
  const scroller = useRef<ScrollView>(null);

  // Takvim yılı: 1 Ocak solda, 31 Aralık sağda; haftalar Pazartesi'den başlar
  const year = parseKey(today).getFullYear();
  const weeks = useMemo(() => {
    const jan1 = `${year}-01-01`;
    const lead = (parseKey(jan1).getDay() + 6) % 7;
    const cells: (string | null)[] = Array(lead).fill(null);
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    for (let i = 0; i < (leap ? 366 : 365); i++) cells.push(addDays(jan1, i));
    const cols: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) cols.push(cells.slice(i, i + 7));
    return cols;
  }, [year]);

  // Harita: "Tümünü göster" yılın tamamını ekrana sığdırır (küçük hücre), kapalıyken büyük hücreyle yatay kaydırılır
  const [fit, setFit] = useState(false);
  const cw = fit ? 4 : CELL;
  const gp = fit ? 1 : GAP;
  // Açılışta bugünün haftası ortada görünsün. İçerik ölçüldükten sonra kaydırılır;
  // mod değişince (fit) yeni kaydırma yapılır, kullanıcı kaydırırsa tekrar zıplatılmaz.
  const scrolled = useRef('');
  const toToday = () => {
    const key = `${fit}-${year}`;
    if (scrolled.current === key) return;
    scrolled.current = key;
    const idx = weeks.findIndex((w) => w.includes(today));
    scroller.current?.scrollTo({ x: fit ? 0 : Math.max(0, idx * (CELL + GAP) - 110), animated: false });
  };

  const stats = useMemo(() => {
    let active = 0, total = 0, streak = 0;
    for (const k of Object.keys(logs)) if (k.startsWith(`${year}-`)) { active += 1; total += dayMinutes(logs, k); }
    let d = logs[today] ? today : addDays(today, -1);
    while (logs[d]) { streak += 1; d = addDays(d, -1); }
    return { active, total, streak };
  }, [logs, today, year]);

  const day = logs[sel] ?? {};
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const entries = Object.entries(day).filter(([id]) => byId.has(id));
  const segs: Seg[] = entries.map(([id, m]) => ({ color: byId.get(id)!.color, minutes: m }));
  const minutes = dayMinutes(logs, sel);

  // Seçili gün için görünen görevler: arşivlenmemiş ve o güne kadar oluşturulmuş (ya da o gün kaydı olan)
  const list = useMemo(() => gunGorevleri(tasks, sel, logs), [tasks, sel, logs]);
  const done = list.filter((t) => t.id in day).length;

  const toggle = (t: Task) => {
    if (t.kind === 'tap') {
      if (t.id in day) setUndone(sel, t.id);
      else {
        setDone(sel, t.id, 0);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } else setAsking(t);
  };

  const dt = parseKey(today);
  const headEl = (
    <>
        <View style={s.head}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[s.hello, onBgSoft]}>Plan ve kule</Text>
            <Text style={[s.title, onBg]}>{dt.getDate()} {MONTHS[dt.getMonth()]} {DAYS[dt.getDay()]}</Text>
          </View>
          <View style={s.streak}>
            <IconFlame size={16} color="#EB6834" />
            <Text style={s.streakText}>{stats.streak} gün seri</Text>
          </View>
        </View>
    </>
  );
  const planEl = (
    <>
        <PlanCard sel={sel} setSel={setSel} />
    </>
  );
  const dersEl = (
    <>
        <DersCard />
    </>
  );
  const kulEl = (
    <>
        <KullanimCard sel={sel} />
    </>
  );
  const towerEl = (
    <>
        {/* Seçili günün 3D kulesi */}
        <LinearGradient colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.40)', 'rgba(255,255,255,0.6)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.dayCard, lift]}>
          <View style={s.tower}>
            <IsoCity segs={entries.length > 0 ? segs : EMPTY_TOWER} size={0.78} />
          </View>
          <View style={{ width: '100%', alignItems: 'center', gap: 6 }}>
            <Text style={s.dayName}>{sel === today ? 'Bugünün kulesi' : `${dayName(sel)} kulesi`}</Text>
            <Text style={s.dayDate}>{dayLabel(sel)}</Text>
            <Text style={[s.dayTotal, entries.length === 0 && s.dayPrompt]}>{minutes > 0 ? fmtMinutes(minutes) : entries.length ? 'Süresiz' : 'Görev bitirdikçe kat çıkar'}</Text>
            <View style={{ gap: 5, marginTop: 2 }}>
              {entries.map(([id, m]) => {
                const t = byId.get(id)!;
                return (
                  <View key={id} style={s.line}>
                    <View style={[s.swatch, { backgroundColor: t.color }]} />
                    <Text style={s.lineName} numberOfLines={1}>{t.name}</Text>
                    <Text style={s.lineVal}>{t.kind === 'timed' ? fmtMinutes(m) : ''}</Text>
                    {t.kind === 'tap' && <IconCheck size={14} color={colors.good} />}
                  </View>
                );
              })}
            </View>
            <CategoryBars items={catTotals(tasks, day)} />
            {sel !== today && (
              <Pressable onPress={() => setSel(today)} style={s.backBtn}><Text style={s.backText}>Bugüne dön</Text></Pressable>
            )}
          </View>
        </LinearGradient>
    </>
  );
  const heatEl = (
    <>
        {/* 365 günlük harita */}
        <LinearGradient colors={['rgba(255,255,255,0.6)', 'rgba(255,255,255,0.40)', 'rgba(255,255,255,0.6)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.heroBorder}>
          <View style={[s.hero, lift]}>
            <View style={s.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={s.heroTitle}>{year} yılı</Text>
                <Text style={s.heroSub}>{stats.active} aktif gün · {fmtMinutes(stats.total)}</Text>
              </View>
              <Pressable onPress={() => setFit((f) => !f)} style={s.fitBtn}>
                <Text style={s.fitText}>{fit ? 'Yakınlaştır' : 'Tümünü göster'}</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row' }}>
              {!fit && (
                <View style={{ width: 30, paddingTop: 20 }}>
                  {WEEKDAY_ROWS.map((w, i) => (
                    <Text key={i} style={s.wd}>{w}</Text>
                  ))}
                </View>
              )}
              <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} onContentSizeChange={toToday}>
                <View>
                  <View style={{ flexDirection: 'row', height: 16, marginBottom: 4 }}>
                    {weeks.map((w, i) => {
                      const first = w.find((c) => c) as string;
                      const m = parseKey(first).getMonth();
                      const prev = i > 0 ? parseKey(weeks[i - 1].find((c) => c) as string).getMonth() : -1;
                      return (
                        <View key={i} style={{ width: cw + gp, overflow: 'visible' }}>
                          {m !== prev && <Text style={[s.month, fit && { fontSize: 8 }]}>{MONTHS_SHORT[m]}</Text>}
                        </View>
                      );
                    })}
                  </View>
                  <View style={{ flexDirection: 'row' }}>
                    {weeks.map((w, i) => (
                      <View key={i} style={{ marginRight: gp }}>
                        {Array.from({ length: 7 }, (_, r) => {
                          const k = w[r];
                          if (!k) return <View key={r} style={{ width: cw, height: cw, marginBottom: gp }} />;
                          const lv = level(dayMinutes(logs, k), !!logs[k]);
                          return (
                            <Pressable
                              key={r}
                              onPress={() => setSel(k)}
                              style={[s.cell, { width: cw, height: cw, marginBottom: gp, borderRadius: fit ? 1.5 : 5, backgroundColor: HEAT[lv] }, k > today && { opacity: 0.45 }, k === today && s.cellToday, k === sel && s.cellSel]}
                            />
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </View>
              </ScrollView>
            </View>
            <View style={s.legend}>
              <Text style={s.legendText}>Az</Text>
              {HEAT.map((c) => <View key={c} style={[s.legendCell, { backgroundColor: c }]} />)}
              <Text style={s.legendText}>Çok</Text>
            </View>
          </View>
        </LinearGradient>
    </>
  );
  const metaOf = (t: Task) => {
    const parts: string[] = [];
    if (t.auto === 'wordy' && wordy) parts.push(`Wordy: ${Math.min(wordy.studied, WORDY_HEDEF)}/${WORDY_HEDEF} kelime`);
    else parts.push(t.kind === 'timed' ? 'Süreli' : 'Süresiz');
    if (t.remind) parts.push(`🔔 ${t.remind}`);
    return parts.join(' · ');
  };
  const tasksEl = (
    <TodayTasks
      list={list}
      day={day}
      logs={logs}
      sel={sel}
      isToday={sel === today}
      canStart={!dersOn}
      metaOf={metaOf}
      onToggle={toggle}
      onStart={(t) => startDers(t.id)}
      onAdd={onAdd}
    />
  );
  const colGap = { gap: 16 } as const;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={wide ? { padding: 28, gap: 18, paddingBottom: 110, width: '100%', maxWidth: 1320, alignSelf: 'center' } : { padding: 16, gap: 16, paddingBottom: 110 }}>
        {headEl}
        {wide ? (
          <>
            <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
              <View style={[colGap, { flex: 2, minWidth: 0 }]}>{planEl}{tasksEl}</View>
              <View style={[colGap, { flex: 1, minWidth: 320 }]}>{towerEl}{dersEl}{kulEl}</View>
            </View>
            {heatEl}
          </>
        ) : (
          <>
            {planEl}{tasksEl}{dersEl}{kulEl}{towerEl}{heatEl}
          </>
        )}
      </ScrollView>

      <Pressable onPress={onAdd} style={s.fabWrap}>
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.fab}>
          <IconPlus size={28} color="#fff" />
        </LinearGradient>
      </Pressable>

      <MinutesModal
        task={asking}
        initial={asking && asking.id in day ? day[asking.id] : null}
        onClose={() => setAsking(null)}
        onSave={(m) => {
          if (asking) setDone(sel, asking.id, m);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          setAsking(null);
        }}
        onUndo={() => {
          if (asking) setUndone(sel, asking.id);
          setAsking(null);
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  hello: { fontSize: 12, fontWeight: '800', color: colors.accent2, letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  streakText: { color: colors.text, fontWeight: '800', fontSize: 13 },

  heroBorder: { borderRadius: 24, padding: 1.5 },
  hero: { backgroundColor: 'rgba(255,255,255,0.28)', borderRadius: 23, padding: 16, gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  heroTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  heroSub: { fontSize: 13, fontWeight: '600', color: colors.textSoft, marginTop: 2 },
  wd: { height: CELL + GAP, fontSize: 10, color: colors.textSoft, fontWeight: '700', lineHeight: CELL },
  month: { position: 'absolute', left: 0, top: 0, fontSize: 11, color: colors.textSoft, fontWeight: '700', width: 40 },
  cell: { width: CELL, height: CELL, marginBottom: GAP, borderRadius: 5 },
  cellToday: { borderWidth: 1.5, borderColor: colors.accent2 },
  cellSel: { borderWidth: 2, borderColor: colors.accent2 },
  fitBtn: { backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 12 },
  fitText: { fontSize: 12, fontWeight: '800', color: colors.accent },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  legendCell: { width: 12, height: 12, borderRadius: 4 },
  legendText: { fontSize: 11, color: colors.textSoft, fontWeight: '700' },

  card: { backgroundColor: colors.card, borderRadius: 24, padding: 14 },
  dayCard: { alignItems: 'center', gap: 8, borderRadius: 26, padding: 18, overflow: 'hidden' },
  tower: { width: '100%', alignItems: 'center', justifyContent: 'center', minHeight: 170 },
  towerEmpty: { width: 90, height: 90, borderRadius: 45, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dayName: { fontSize: 13, fontWeight: '800', color: colors.accent, textTransform: 'uppercase', letterSpacing: 0.6, textAlign: 'center' },
  dayDate: { fontSize: 15, fontWeight: '700', color: colors.textSoft, textAlign: 'center' },
  dayTotal: { fontSize: 30, fontWeight: '900', color: colors.text, textAlign: 'center' },
  dayPrompt: { fontSize: 15, color: colors.textSoft },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  lineName: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  lineVal: { fontSize: 14, fontWeight: '800', color: colors.text },
  backBtn: { alignSelf: 'flex-start', marginTop: 6, backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 12 },
  backText: { fontSize: 13, fontWeight: '800', color: colors.text },

  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  secTitle: { fontSize: 20, fontWeight: '900', color: colors.text },
  secSub: { fontSize: 15, fontWeight: '800', color: colors.textSoft },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.surface, overflow: 'hidden', marginTop: -6 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 18, padding: 16, paddingLeft: 12 },
  impName: { fontSize: 17, fontWeight: '800', color: colors.text },
  rowBar: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  play: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  playText: { fontSize: 13, fontWeight: '900', paddingLeft: 2 },
  miniTower: { width: 48, height: 64, overflow: 'hidden' },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.textSoft, marginTop: 2 },
  empty: { backgroundColor: colors.card, borderRadius: 18, padding: 20, gap: 6 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  emptySub: { fontSize: 14, color: colors.textSoft, lineHeight: 20 },
  fabWrap: { position: 'absolute', right: 20, bottom: 20 },
  fab: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
});







