import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TASK_COLORS, colors, lift } from './theme';
import { dateKey, dayMinutes, fmtMinutes, gunGorevleri, useStore } from './store';
import { useKullanim, usePlan } from './sync';

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

function Box({ wide, label, value, sub, color }: { wide: boolean; label: string; value: string; sub?: string; color: string }) {
  return (
    <View style={[s.box, lift, !wide && s.boxPhone]}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={s.label} numberOfLines={1}>{label}</Text>
      <Text style={s.value} numberOfLines={1}>{value}</Text>
      <Text style={s.sub} numberOfLines={1}>{sub || ' '}</Text>
    </View>
  );
}

// Bugünün 4 özet kutusu: çalışılan süre, tamamlanan görev, plan bloğu, ekran süresi
export function SummaryBoxes({ wide }: { wide: boolean }) {
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  const plan = usePlan();
  const kul = useKullanim();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  const today = dateKey(now);
  const minutes = dayMinutes(logs, today);
  const { done, total } = useMemo(() => {
    const day = logs[today] ?? {};
    const list = gunGorevleri(tasks, today, logs);
    return { done: list.filter((t) => t.id in day).length, total: list.length };
  }, [tasks, logs, today]);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const blocks = [...(plan?.days[today] ?? [])].sort((a, b) => toMin(a.s) - toMin(b.s));
  const endOf = (b: { s: string; e: string }) => (toMin(b.e) <= toMin(b.s) ? 1440 : toMin(b.e));
  const cur = blocks.find((b) => nowMin >= toMin(b.s) && nowMin < endOf(b));
  const nxt = cur ? undefined : blocks.find((b) => toMin(b.s) > nowMin);
  const blk = cur ?? nxt;

  const key = 'd' + today.replace(/-/g, '');
  const ekran = kul ? (kul.pc[key]?.toplam ?? 0) + (kul.tel[key]?.toplam ?? 0) : 0;
  const hasEkran = !!kul && (!!kul.pc[key] || !!kul.tel[key]);

  const boxes = [
    <Box wide={wide} key="a" label="Bugün çalışılan" value={fmtMinutes(minutes)} sub={minutes ? 'toplam süre' : 'henüz kayıt yok'} color={TASK_COLORS[0]} />,
    <Box wide={wide} key="b" label="Tamamlanan görev" value={`${done}/${total}`} sub={total ? `%${Math.round((done / total) * 100)}` : 'görev yok'} color={TASK_COLORS[2]} />,
    <Box wide={wide} key="c" label={cur ? 'Şimdi' : 'Sıradaki'} value={blk ? blk.s : '—'} sub={blk ? blk.t : 'plan yok'} color={TASK_COLORS[3]} />,
    <Box wide={wide} key="d" label="Ekran süresi" value={hasEkran ? fmtMinutes(ekran) : '—'} sub={hasEkran ? 'bilgisayar + telefon' : 'veri yok'} color={TASK_COLORS[4]} />,
  ];
  return <View style={wide ? s.rowWide : s.grid}>{boxes}</View>;
}

const s = StyleSheet.create({
  rowWide: { flexDirection: 'row', gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  boxPhone: { flexBasis: '45%' },
  box: { flexGrow: 1, flexBasis: '22%', minWidth: 0, backgroundColor: colors.card, borderRadius: 24, padding: 14, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, marginBottom: 4 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  value: { fontSize: 24, fontWeight: '900', color: colors.text },
  sub: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
});
