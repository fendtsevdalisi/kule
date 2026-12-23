import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IMPORTANT, colors, lift } from './theme';
import { addDays, bekleyenIsler, dateKey, parseKey, setDone, useStore } from './store';
import { PlanBlock, usePlan } from './sync';

// Blok türlerinin rengi; görev renkleriyle aynı palet (theme.TASK_COLORS)
const KINDS: Record<string, { color: string; label: string }> = {
  okul: { color: '#2A78D6', label: 'Okul' },
  calisma: { color: colors.accent, label: 'Çalışma' },
  ing: { color: '#1BAF7A', label: 'İngilizce' },
  ai: { color: '#6250D6', label: 'Yapay zeka' },
  sinav: { color: IMPORTANT, label: 'Sınav' },
  namaz: { color: '#EB6834', label: 'Namaz' },
  spor: { color: '#E87BA4', label: 'Spor' },
  kitap: { color: '#6250D6', label: 'Kitap' },
};
const SOFT = '#A9AFB8'; // mola, yol, serbest
const colorOf = (k: string) => KINDS[k]?.color ?? SOFT;

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
// Gece yarısını geçen blok (23:30–07:00) o gün için gün sonuna kadar sayılır
const endMin = (b: PlanBlock) => (toMin(b.e) <= toMin(b.s) ? 24 * 60 : toMin(b.e));

// Ana sayfadaki saat saat plan. Gün, haritada seçilen günle aynıdır; oklarla da değişir.
export function PlanCard({ sel, setSel }: { sel: string; setSel: (k: string) => void }) {
  const plan = usePlan();
  const today = dateKey(new Date());
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  if (!plan) return null;

  const blocks = [...(plan.days[sel] ?? [])].sort((a, b) => toMin(a.s) - toMin(b.s));
  const isToday = sel === today;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const current = isToday ? blocks.findIndex((b) => nowMin >= toMin(b.s) && nowMin < endMin(b)) : -1;
  const next = isToday && current < 0 ? blocks.findIndex((b) => toMin(b.s) > nowMin) : -1;
  const d = parseKey(sel);
  const hasPrev = !!plan.days[addDays(sel, -1)];
  const hasNext = !!plan.days[addDays(sel, 1)];

  return (
    <View style={[s.card, lift]}>
      <View style={s.top}>
        <Pressable onPress={() => hasPrev && setSel(addDays(sel, -1))} style={[s.arrow, !hasPrev && { opacity: 0.3 }]}>
          <Text style={s.arrowText}>‹</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={s.title}>{isToday ? 'Bugünün planı' : `${DAYS[d.getDay()]} planı`}</Text>
          <Text style={s.sub}>{d.getDate()} {MONTHS[d.getMonth()]} {DAYS[d.getDay()]}</Text>
        </View>
        <Pressable onPress={() => hasNext && setSel(addDays(sel, 1))} style={[s.arrow, !hasNext && { opacity: 0.3 }]}>
          <Text style={s.arrowText}>›</Text>
        </Pressable>
      </View>

      {/* 15.11: tek seferlik işler saati geçse de kaybolmaz; yapılana kadar planın başında bekler */}
      {isToday && (() => {
        const is = bekleyenIsler(tasks, today, logs);
        if (!is.length) return null;
        return (
          <View style={s.bekle}>
            <Text style={s.bekleBas}>Yapılmadan geçmez · {is.length} iş</Text>
            {is.map((t) => (
              <Pressable key={t.id} onPress={() => setDone(today, t.id, 0)} style={s.bekleRow}>
                <View style={[s.bekleKutu, { borderColor: t.color }]} />
                <Text style={s.bekleAd}>{t.name}</Text>
                {t.createdAt < today && <Text style={s.bekleGun}>{t.createdAt.slice(8, 10)}.{t.createdAt.slice(5, 7)}'den beri</Text>}
              </Pressable>
            ))}
          </View>
        );
      })()}
      {blocks.length === 0 && <Text style={s.sub}>Bu gün için plan yok.</Text>}
      {blocks.map((b, i) => {
        const c = colorOf(b.k);
        const on = i === current;
        const past = isToday && endMin(b) <= nowMin;
        const soft = !KINDS[b.k];
        return (
          <View key={i} style={[s.row, on && { borderColor: c, backgroundColor: 'rgba(255,255,255,0.7)' }, past && { opacity: 0.45 }]}>
            <View style={s.time}>
              <Text style={s.timeText}>{b.s}</Text>
              <Text style={s.timeEnd}>{b.e}</Text>
            </View>
            <View style={[s.bar, { backgroundColor: c }, soft && { opacity: 0.5 }]} />
            <View style={{ flex: 1 }}>
              <View style={s.nameRow}>
                <Text style={[s.name, soft && { color: colors.textSoft }]} numberOfLines={2}>{b.t}</Text>
                {on && <Text style={[s.badge, { backgroundColor: c }]}>ŞİMDİ</Text>}
                {i === next && <Text style={[s.badge, { backgroundColor: SOFT }]}>SIRADAKİ</Text>}
              </View>
              {!!b.n && <Text style={s.note}>{b.n}</Text>}
            </View>
          </View>
        );
      })}

      <View style={s.legend}>
        {Object.values(KINDS).map((k) => (
          <View key={k.label} style={s.legendItem}>
            <View style={[s.dot, { backgroundColor: k.color }]} />
            <Text style={s.legendText}>{k.label}</Text>
          </View>
        ))}
      </View>
      {!isToday && (
        <Pressable onPress={() => setSel(today)} style={s.backBtn}><Text style={s.backText}>Bugüne dön</Text></Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  bekle: { backgroundColor: 'rgba(217,84,63,0.10)', borderRadius: 14, padding: 10, gap: 6, borderWidth: 1, borderColor: 'rgba(217,84,63,0.35)' },
  bekleBas: { fontSize: 12, fontWeight: '800', color: '#B5413A', letterSpacing: 0.3 },
  bekleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  bekleKutu: { width: 20, height: 20, borderRadius: 6, borderWidth: 2.2 },
  bekleAd: { flex: 1, fontSize: 14, fontWeight: '700', color: '#1E2B26' },
  bekleGun: { fontSize: 11, fontWeight: '700', color: '#B5413A' },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  arrow: { width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 22, fontWeight: '700', color: colors.text, marginTop: -3 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, fontWeight: '600', color: colors.textSoft, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 10, borderRadius: 14, borderWidth: 1.5, borderColor: 'transparent', paddingVertical: 8, paddingHorizontal: 8 },
  time: { width: 46, justifyContent: 'space-between' },
  timeText: { fontSize: 13, fontWeight: '700', color: colors.text },
  timeEnd: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  bar: { width: 4, borderRadius: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontSize: 14.5, fontWeight: '700', color: colors.text },
  badge: { fontSize: 10, fontWeight: '900', color: '#fff', paddingVertical: 2, paddingHorizontal: 7, borderRadius: 8, overflow: 'hidden' },
  note: { fontSize: 12.5, color: colors.textSoft, marginTop: 2, lineHeight: 17 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4, paddingHorizontal: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  legendText: { fontSize: 11, fontWeight: '700', color: colors.textSoft },
  backBtn: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 12 },
  backText: { fontSize: 13, fontWeight: '800', color: colors.text },
});
