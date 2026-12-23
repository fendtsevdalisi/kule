import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { GRADIENT, colors, gridSpan, gridTwo, lift, onBg } from './theme';
import { CategoryBars, catTotals } from './Ders';
import { Task, addDays, dateKey, fmtMinutes, parseKey, useStore } from './store';

const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, "Segoe UI", sans-serif' : undefined;

type Range = 'hafta' | 'ay' | 'yil';
const RANGES: { id: Range; label: string; days: number }[] = [
  { id: 'hafta', label: 'Hafta', days: 7 },
  { id: 'ay', label: 'Ay', days: 30 },
  { id: 'yil', label: 'Yıl', days: 365 },
];
const WD = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const monIdx = (k: string) => (parseKey(k).getDay() + 6) % 7; // Pazartesi = 0

type Part = { task: Task; m: number };
type Bucket = { label: string; long: string; parts: Part[] };
const sum = (p: Part[]) => p.reduce((a, b) => a + b.m, 0);

const axisLabel = (m: number) => (m === 0 ? '0' : m % 60 === 0 ? `${m / 60} sa` : `${m} dk`);

export function ChartsScreen({ wide = false }: { wide?: boolean }) {
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  const [range, setRange] = useState<Range>('hafta');
  const [selIdx, setSelIdx] = useState<number | null>(null);
  const today = dateKey(new Date());
  const days = RANGES.find((r) => r.id === range)!.days;
  const startKey = addDays(today, -(days - 1));

  const dayKeys = useMemo(() => Array.from({ length: days }, (_, i) => addDays(startKey, i)), [startKey, days]);
  const partsOf = (k: string): Part[] =>
    tasks.map((t) => ({ task: t, m: logs[k]?.[t.id] ?? 0 })).filter((p) => p.m > 0);

  const buckets: Bucket[] = useMemo(() => {
    if (range === 'yil') {
      const out: Bucket[] = [];
      const now = parseKey(today);
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const acc = new Map<string, number>();
        for (const k of Object.keys(logs)) if (k.startsWith(ym)) for (const [id, m] of Object.entries(logs[k])) acc.set(id, (acc.get(id) ?? 0) + m);
        const parts = tasks.map((t) => ({ task: t, m: acc.get(t.id) ?? 0 })).filter((p) => p.m > 0);
        out.push({ label: MONTHS_SHORT[d.getMonth()], long: `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`, parts });
      }
      return out;
    }
    return dayKeys.map((k) => {
      const d = parseKey(k);
      return {
        label: range === 'hafta' ? WD[monIdx(k)] : String(d.getDate()),
        long: `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${WD[monIdx(k)]}`,
        parts: partsOf(k),
      };
    });
  }, [range, dayKeys, logs, tasks, today]);

  // Varsayılan seçim: verisi olan en son çubuk
  const lastWithData = (() => {
    for (let i = buckets.length - 1; i >= 0; i--) if (buckets[i].parts.length) return i;
    return buckets.length - 1;
  })();
  const sel = selIdx !== null && selIdx < buckets.length ? selIdx : lastWithData;

  // Özetler
  const summary = useMemo(() => {
    let total = 0, active = 0, best = 0, bestKey = '';
    const perTask = new Map<string, number>();
    const doneDays = new Map<string, number>();
    for (const k of dayKeys) {
      const day = logs[k];
      if (!day) continue;
      active += 1;
      let t = 0;
      for (const [id, m] of Object.entries(day)) {
        t += m;
        perTask.set(id, (perTask.get(id) ?? 0) + m);
        doneDays.set(id, (doneDays.get(id) ?? 0) + 1);
      }
      total += t;
      if (t > best) { best = t; bestKey = k; }
    }
    return { total, active, best, bestKey, perTask, doneDays };
  }, [dayKeys, logs]);

  // Haftanın günlerine göre ortalama (aralıktaki tüm günler dahil, boş günler 0)
  const weekday = useMemo(() => {
    const tot = Array(7).fill(0), cnt = Array(7).fill(0);
    for (const k of dayKeys) {
      const i = monIdx(k);
      cnt[i] += 1;
      for (const m of Object.values(logs[k] ?? {})) tot[i] += m;
    }
    return tot.map((t, i) => (cnt[i] ? Math.round(t / cnt[i]) : 0));
  }, [dayKeys, logs]);

  const catRange = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const k of dayKeys) for (const [id, m] of Object.entries(logs[k] ?? {})) acc[id] = (acc[id] ?? 0) + m;
    return catTotals(tasks, acc);
  }, [dayKeys, logs, tasks]);
  const shownTasks = tasks.filter((t) => (summary.perTask.get(t.id) ?? 0) > 0 || summary.doneDays.has(t.id));
  const timed = tasks.filter((t) => (summary.perTask.get(t.id) ?? 0) > 0);
  const empty = summary.active === 0;

  return (
    <ScrollView contentContainerStyle={wide ? ([{ padding: 24, rowGap: 16, paddingBottom: 40, width: '100%', maxWidth: 1280, alignSelf: 'center' }, gridTwo] as object[]) : { padding: 16, gap: 16, paddingBottom: 40 }}>
      <Text style={[s.h, onBg, wide && gridSpan]}>Grafikler</Text>

      <View style={[s.seg, wide && gridSpan]}>
        {RANGES.map((r) => (
          <Pressable key={r.id} onPress={() => { setRange(r.id); setSelIdx(null); }} style={[s.segItem, range === r.id && s.segOn]}>
            <Text style={[s.segText, range === r.id && { color: colors.onInk }]}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      {empty ? (
        <View style={[s.card, lift]}>
          <Text style={s.cardTitle}>Bu aralıkta kayıt yok</Text>
          <Text style={s.muted}>Bugün sekmesinden görev işaretledikçe grafikler burada dolacak.</Text>
        </View>
      ) : (
        <>
          <View style={[s.tiles, wide && gridSpan]}>
            <Tile label="Toplam süre" value={fmtMinutes(summary.total)} />
            <Tile label="Aktif gün" value={`${summary.active}`} />
            <Tile label="En iyi gün" value={fmtMinutes(summary.best)} sub={summary.bestKey ? `${parseKey(summary.bestKey).getDate()} ${MONTHS_SHORT[parseKey(summary.bestKey).getMonth()]}` : ''} />
          </View>

          {/* Süre grafiği */}
          <View style={[s.card, lift]}>
            <Text style={s.cardTitle}>{range === 'yil' ? 'Aylık süre' : 'Günlük süre'}</Text>
            <Readout b={buckets[sel]} />
            <BarChart buckets={buckets} sel={sel} onSel={setSelIdx} labelEvery={range === 'ay' ? 5 : 1} />
            {timed.length >= 2 && <Legend items={timed.map((t) => ({ color: t.color, name: t.name }))} />}
          </View>

          {/* Kategoriler */}
          {catRange.length > 0 && (
            <View style={[s.card, lift]}>
              <Text style={s.cardTitle}>Kategoriler</Text>
              <CategoryBars items={catRange} />
            </View>
          )}

          {/* Dağılım */}
          {timed.length > 0 && (
            <View style={[s.card, lift]}>
              <Text style={s.cardTitle}>Süre dağılımı</Text>
              <View style={s.donutRow}>
                <Donut items={timed.map((t) => ({ color: t.color, v: summary.perTask.get(t.id) ?? 0 }))} total={summary.total} />
                <View style={{ flex: 1, gap: 10 }}>
                  {timed.map((t) => {
                    const m = summary.perTask.get(t.id) ?? 0;
                    return (
                      <View key={t.id} style={s.lrow}>
                        <View style={[s.swatch, { backgroundColor: t.color }]} />
                        <Text style={s.lname} numberOfLines={1}>{t.name}</Text>
                        <Text style={s.lval}>{Math.round((m / summary.total) * 100)}%</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* Haftanın günleri */}
          <View style={[s.card, lift]}>
            <Text style={s.cardTitle}>Haftanın günlerine göre ortalama</Text>
            <WeekdayBars values={weekday} />
          </View>

          {/* Görev başına */}
          <View style={[s.card, lift]}>
            <Text style={s.cardTitle}>Görevler</Text>
            <View style={{ gap: 16 }}>
              {shownTasks.map((t) => {
                const from = t.createdAt > startKey ? t.createdAt : startKey;
                const span = Math.max(1, Math.round((parseKey(today).getTime() - parseKey(from).getTime()) / 86400000) + 1);
                const done = summary.doneDays.get(t.id) ?? 0;
                const pct = Math.min(1, done / span);
                const m = summary.perTask.get(t.id) ?? 0;
                return (
                  <View key={t.id} style={{ gap: 6 }}>
                    <View style={s.lrow}>
                      <View style={[s.swatch, { backgroundColor: t.color }]} />
                      <Text style={s.lname} numberOfLines={1}>{t.name}</Text>
                      <Text style={s.lval}>{t.kind === 'timed' ? fmtMinutes(m) : `${done} gün`}</Text>
                    </View>
                    <View style={s.track}>
                      <View style={{ width: `${Math.max(2, pct * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: t.color }} />
                    </View>
                    <Text style={s.muted}>{done} / {span} gün yapıldı · %{Math.round(pct * 100)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={[s.tile, lift]}>
      <Text style={s.tileLabel}>{label}</Text>
      <Text style={s.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {!!sub && <Text style={s.tileSub}>{sub}</Text>}
    </View>
  );
}

function Legend({ items }: { items: { color: string; name: string }[] }) {
  return (
    <View style={s.legend}>
      {items.map((i) => (
        <View key={i.name + i.color} style={s.legendItem}>
          <View style={[s.swatch, { backgroundColor: i.color }]} />
          <Text style={s.legendText}>{i.name}</Text>
        </View>
      ))}
    </View>
  );
}

// Seçili çubuğun değerleri (dokununca güncellenir)
function Readout({ b }: { b: Bucket }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Text style={s.readTotal}>{fmtMinutes(sum(b.parts))}</Text>
        <Text style={s.muted}>{b.long}</Text>
      </View>
      <View style={s.legend}>
        {b.parts.map((p) => (
          <View key={p.task.id} style={s.legendItem}>
            <View style={[s.swatch, { backgroundColor: p.task.color }]} />
            <Text style={s.legendText}>{p.task.name} · {fmtMinutes(p.m)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const STEPS = [15, 30, 60, 120, 180, 240, 360, 480, 720];

function BarChart({ buckets, sel, onSel, labelEvery }: { buckets: Bucket[]; sel: number; onSel: (i: number) => void; labelEvery: number }) {
  const [w, setW] = useState(300);
  const H = 190, L = 44, B = 24, T = 10;
  const totals = buckets.map((b) => sum(b.parts));
  const maxV = Math.max(30, ...totals);
  const step = STEPS.find((x) => maxV / x <= 4) ?? 720;
  const top = Math.ceil(maxV / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const ph = H - T - B;
  const pw = Math.max(50, w - L);
  const slot = pw / buckets.length;
  const bw = Math.min(30, slot * 0.62);
  const y = (v: number) => T + ph - (v / top) * ph;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Svg width={w} height={H}>
        {ticks.map((v) => (
          <G key={v}>
            <Line x1={L} x2={w} y1={y(v)} y2={y(v)} stroke={v === 0 ? colors.gridStrong : colors.grid} strokeWidth={1} />
            <SvgText fontFamily={FONT} x={L - 8} y={y(v) + 4} fontSize={11} fill={colors.textSoft} textAnchor="end">{axisLabel(v)}</SvgText>
          </G>
        ))}
        {buckets.map((b, i) => {
          const cx = L + slot * i + slot / 2;
          let cum = 0;
          return (
            <G key={i}>
              {i === sel && <Rect x={L + slot * i + 1} y={T} width={slot - 2} height={ph} rx={6} fill={colors.accent} fillOpacity={0.10} />}
              {b.parts.map((p) => {
                const y1 = y(cum), y2 = y(cum + p.m);
                cum += p.m;
                return <Rect key={p.task.id} x={cx - bw / 2} y={y2} width={bw} height={Math.max(1, y1 - y2)} rx={4} fill={p.task.color} stroke={colors.gap} strokeWidth={2} />;
              })}
              {((buckets.length - 1 - i) % labelEvery === 0) && (
                <SvgText fontFamily={FONT} x={cx} y={H - 6} fontSize={11} fill={i === sel ? colors.text : colors.textSoft} fontWeight={i === sel ? '700' : '400'} textAnchor="middle">{b.label}</SvgText>
              )}
              <Rect x={L + slot * i} y={T} width={slot} height={ph + B} fill="#000000" fillOpacity={0.001} onPress={() => onSel(i)} />
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

function Donut({ items, total }: { items: { color: string; v: number }[]; total: number }) {
  const size = 140, r = 52, sw = 18, c = 2 * Math.PI * r;
  let off = 0;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.grid} strokeWidth={sw} fill="none" />
      {items.map((it, i) => {
        const len = (it.v / total) * c;
        const el = (
          <Circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={it.color}
            strokeWidth={sw}
            fill="none"
            strokeDasharray={`${Math.max(0, len - (items.length > 1 ? 3 : 0))} ${c}`}
            strokeDashoffset={-off}
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        );
        off += len;
        return el;
      })}
      <SvgText fontFamily={FONT} x={size / 2} y={size / 2 + 2} fontSize={15} fontWeight="800" fill={colors.text} textAnchor="middle">{fmtMinutes(total)}</SvgText>
      <SvgText fontFamily={FONT} x={size / 2} y={size / 2 + 20} fontSize={11} fill={colors.textSoft} textAnchor="middle">toplam</SvgText>
    </Svg>
  );
}

function WeekdayBars({ values }: { values: number[] }) {
  const [w, setW] = useState(300);
  const H = 150, T = 22, B = 22;
  const max = Math.max(1, ...values);
  const best = values.indexOf(Math.max(...values));
  const slot = w / 7;
  const bw = Math.min(30, slot * 0.6);
  const ph = H - T - B;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Svg width={w} height={H}>
        <Line x1={0} x2={w} y1={T + ph} y2={T + ph} stroke={colors.gridStrong} strokeWidth={1} />
        {values.map((v, i) => {
          const h = (v / max) * ph;
          const cx = slot * i + slot / 2;
          return (
            <G key={i}>
              <Rect x={cx - bw / 2} y={T + ph - Math.max(v > 0 ? 3 : 0, h)} width={bw} height={Math.max(v > 0 ? 3 : 0, h)} rx={4} fill={i === best && v > 0 ? GRADIENT[1] : GRADIENT[0]} />
              {i === best && v > 0 && (
                <SvgText fontFamily={FONT} x={cx} y={T + ph - h - 6} fontSize={11} fontWeight="700" fill={colors.text} textAnchor="middle">{fmtMinutes(v)}</SvgText>
              )}
              <SvgText fontFamily={FONT} x={cx} y={H - 6} fontSize={11} fill={colors.textSoft} textAnchor="middle">{WD[i]}</SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  h: { fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: colors.line },
  segItem: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  segOn: { backgroundColor: colors.ink },
  segText: { fontSize: 14, fontWeight: '800', color: colors.textSoft },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 3 },
  tileLabel: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  tileValue: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  tileSub: { fontSize: 12, color: colors.textSoft },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 14 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  muted: { fontSize: 13, color: colors.textSoft, fontWeight: '600', lineHeight: 19 },
  readTotal: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 13, fontWeight: '700', color: colors.textSoft },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  lrow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lname: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  lval: { fontSize: 15, fontWeight: '800', color: colors.text },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surface, overflow: 'hidden' },
});

