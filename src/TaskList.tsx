import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { accentA, colors, lift, tint, webHover } from './theme';
import { CATEGORIES, Task, addDays, fmtMinutes } from './store';
import { MiniBars, Progress } from './Anim';
import { IconCheck, IconPlay } from './Icons';
import { repeatLabel } from './Modals';

type Logs = Record<string, Record<string, number>>;

// Görevin son 14 günü: süreli görevde dakika, süresizde yapıldıysa sabit çubuk
export const last14 = (logs: Logs, t: Task, end: string) =>
  Array.from({ length: 14 }, (_, i) => {
    const m = logs[addDays(end, i - 13)]?.[t.id];
    return m === undefined ? 0 : t.kind === 'timed' ? Math.max(m, 1) : 1;
  });

// Kategoriye göre gruplar (sıra: CATEGORIES, sonra kategorisizler "Diğer")
export const TEK_GRUP = 'Bekleyen işler';
export function groupByCat(list: Task[]) {
  const by = new Map<string, Task[]>();
  by.set(TEK_GRUP, []);
  for (const c of CATEGORIES) by.set(c, []);
  for (const t of list) {
    const c = t.tek ? TEK_GRUP : t.cat && by.has(t.cat) ? t.cat : 'Diğer';
    by.get(c)!.push(t);
  }
  return [...by.entries()].filter(([, v]) => v.length);
}

const CAT_COLOR: Record<string, string> = { [TEK_GRUP]: '#D9543F', Ders: '#2A78D6', Proje: '#6250D6', 'Kişisel gelişim': '#1BAF7A', Diğer: '#7D8B84' };

// "Plan ve kule" sayfasındaki günün görevleri
export function TodayTasks({ list, day, logs, sel, isToday, canStart, metaOf, onToggle, onStart, onAdd }: {
  list: Task[]; day: Record<string, number>; logs: Logs; sel: string; isToday: boolean; canStart: boolean;
  metaOf: (t: Task) => string; onToggle: (t: Task) => void; onStart: (t: Task) => void; onAdd: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'wait' | 'done'>('all');
  const done = list.filter((t) => t.id in day).length;
  const minutes = list.reduce((a, t) => a + (day[t.id] ?? 0), 0);
  const shown = list.filter((t) => (filter === 'all' ? true : filter === 'done' ? t.id in day : !(t.id in day)));
  const groups = useMemo(() => groupByCat(shown), [shown]);

  return (
    <View style={[s.card, lift]}>
      <View style={s.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.title}>{isToday ? 'Bugünün görevleri' : 'Günün görevleri'}</Text>
          <Text style={s.sub}>{done} / {list.length} tamam{minutes ? ` · ${fmtMinutes(minutes)}` : ''}</Text>
        </View>
        <View style={s.seg}>
          {(['all', 'wait', 'done'] as const).map((f) => (
            <Pressable key={f} onPress={() => setFilter(f)} style={[s.segBtn, filter === f && s.segOn]}>
              <Text style={[s.segText, filter === f && { color: '#fff' }]}>{f === 'all' ? 'Tümü' : f === 'wait' ? 'Bekleyen' : 'Biten'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Progress value={list.length ? done / list.length : 0} color={colors.accent} height={6} />

      {list.length === 0 && (
        <Pressable onPress={onAdd} style={s.empty}>
          <Text style={s.rowName}>Henüz görev yok</Text>
          <Text style={s.sub}>İlk görevini eklemek için dokun.</Text>
        </Pressable>
      )}
      {list.length > 0 && shown.length === 0 && <Text style={[s.sub, { paddingVertical: 14, textAlign: 'center' }]}>{filter === 'done' ? 'Henüz biten görev yok.' : 'Hepsi bitti, eline sağlık.'}</Text>}

      {groups.map(([cat, items]) => (
        <View key={cat}>
          <View style={s.groupHead}>
            <View style={[s.groupDot, { backgroundColor: CAT_COLOR[cat] ?? '#7D8B84' }]} />
            <Text style={s.groupText}>{cat.toLocaleUpperCase('tr')}</Text>
            <Text style={s.groupN}>{items.filter((t) => t.id in day).length}/{items.length}</Text>
          </View>
          {items.map((t) => {
            const on = t.id in day;
            return (
              <Pressable key={t.id} onPress={() => onToggle(t)} style={({ hovered }: any) => [s.row, webHover, hovered && s.rowHover]}>
                <View style={[s.check, { borderColor: t.color }, on && { backgroundColor: t.color }]}>{on && <IconCheck size={13} color="#fff" />}</View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[s.rowName, on && s.rowDone]} numberOfLines={1}>{t.name}</Text>
                  <Text style={s.rowMeta} numberOfLines={1}>{metaOf(t)}</Text>
                </View>
                <View style={s.spark}>
                  <MiniBars values={last14(logs, t, sel)} color={t.color} height={22} />
                </View>
                <Text style={[s.val, on && { color: colors.text, backgroundColor: t.color + '22' }]}>{on ? (t.kind === 'timed' ? fmtMinutes(day[t.id]) : 'Yapıldı') : t.kind === 'timed' ? '— dk' : '—'}</Text>
                {t.kind === 'timed' && isToday && canStart ? (
                  <Pressable onPress={() => onStart(t)} hitSlop={6} style={({ hovered }: any) => [s.play, { backgroundColor: t.color + (hovered ? '33' : '1A') }]}>
                    <IconPlay size={11} color={t.color} />
                  </Pressable>
                ) : (
                  <View style={s.playGhost} />
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// Görevler sayfasındaki tablo
export function TaskTable({ tasks, logs, today, wide, onEdit, onAdd }: { tasks: Task[]; logs: Logs; today: string; wide: boolean; onEdit: (t: Task) => void; onAdd: () => void }) {
  const [cat, setCat] = useState('Tümü');
  const groups = groupByCat(cat === 'Tümü' ? tasks : tasks.filter((t) => (t.cat && CATEGORIES.includes(t.cat) ? t.cat : 'Diğer') === cat));
  const week = (t: Task) => Array.from({ length: 7 }, (_, i) => logs[addDays(today, -i)]?.[t.id]).filter((m) => m !== undefined) as number[];
  const cats = ['Tümü', ...CATEGORIES.filter((c) => tasks.some((t) => (t.cat && CATEGORIES.includes(t.cat) ? t.cat : 'Diğer') === c))];

  return (
    <View style={[s.card, lift, { padding: 0, gap: 0, overflow: 'hidden' }]}>
      <View style={[s.head, { padding: 18, paddingBottom: 12 }]}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {cats.map((c) => (
            <Pressable key={c} onPress={() => setCat(c)} style={({ hovered }: any) => [s.chip, webHover, cat === c && s.chipOn, cat !== c && hovered && { backgroundColor: 'rgba(255,255,255,0.75)' }]}>
              {c !== 'Tümü' && <View style={[s.groupDot, { backgroundColor: CAT_COLOR[c] }]} />}
              <Text style={[s.chipText, cat === c && { color: '#fff' }]}>{c}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {wide && (
        <View style={[s.tr, s.th]}>
          <Text style={[s.thText, { flex: 2.4 }]}>GÖREV</Text>
          <Text style={[s.thText, { flex: 1 }]}>TÜR</Text>
          <Text style={[s.thText, { flex: 1.4 }]}>HATIRLATICI</Text>
          <Text style={[s.thText, { width: 110 }]}>SON 14 GÜN</Text>
          <Text style={[s.thText, { width: 90, textAlign: 'right' }]}>BU HAFTA</Text>
          <View style={{ width: 70 }} />
        </View>
      )}
      {groups.map(([g, items]) => (
        <View key={g}>
          <View style={[s.groupHead, { paddingHorizontal: 18 }]}>
            <View style={[s.groupDot, { backgroundColor: CAT_COLOR[g] ?? '#7D8B84' }]} />
            <Text style={s.groupText}>{g.toLocaleUpperCase('tr')}</Text>
            <Text style={s.groupN}>{items.length}</Text>
          </View>
          {items.map((t) => {
            const w = week(t);
            const wTxt = t.kind === 'timed' ? (w.length ? fmtMinutes(w.reduce((a, b) => a + b, 0)) : '—') : `${w.length}/7 gün`;
            const rem = t.remind ? `${t.remind} · ${repeatLabel(t)}` : '—';
            return (
              <Pressable key={t.id} onPress={() => onEdit(t)} style={({ hovered }: any) => [s.tr, webHover, hovered && s.rowHover]}>
                <View style={{ flex: 2.4, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <View style={[s.colorTile, { backgroundColor: t.color + '22' }]}><View style={[s.colorDot, { backgroundColor: t.color }]} /></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.rowName} numberOfLines={1}>{t.name}</Text>
                    {!wide && <Text style={s.rowMeta} numberOfLines={1}>{t.kind === 'timed' ? 'Süreli' : 'Süresiz'}{t.remind ? ` · ${rem}` : ''}</Text>}
                  </View>
                </View>
                {wide && (
                  <View style={{ flex: 1 }}>
                    <Text style={[s.pill, t.kind === 'timed' ? s.pillTimed : s.pillTap]}>{t.kind === 'timed' ? 'Süreli' : 'Süresiz'}</Text>
                  </View>
                )}
                {wide && <Text style={[s.cell, { flex: 1.4 }]} numberOfLines={1}>{rem}</Text>}
                <View style={{ width: wide ? 110 : 70 }}>
                  <MiniBars values={last14(logs, t, today)} color={t.color} height={22} />
                </View>
                {wide && <Text style={[s.cell, { width: 90, textAlign: 'right', fontWeight: '800', color: colors.text }]}>{wTxt}</Text>}
                <Text style={[s.edit, { width: wide ? 70 : 56 }]}>Düzenle</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Pressable onPress={onAdd} style={({ hovered }: any) => [s.addRow, webHover, hovered && s.rowHover]}>
        <Text style={s.addText}>+ Yeni görev ekle</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, fontWeight: '500', color: colors.textSoft },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 12, padding: 3, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  segBtn: { paddingVertical: 5, paddingHorizontal: 11, borderRadius: 9 },
  segOn: { backgroundColor: colors.cta },
  segText: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  empty: { padding: 18, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.45)', gap: 4, alignItems: 'center' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, paddingBottom: 4, paddingHorizontal: 6 },
  groupDot: { width: 7, height: 7, borderRadius: 4 },
  groupText: { flex: 1, fontSize: 10.5, fontWeight: '800', letterSpacing: 1, color: colors.textSoft },
  groupN: { fontSize: 11, fontWeight: '700', color: colors.textSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 14 },
  rowHover: { backgroundColor: 'rgba(255,255,255,0.6)' },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  rowDone: { color: colors.textSoft, textDecorationLine: 'line-through' },
  rowMeta: { fontSize: 12, color: colors.textSoft, marginTop: 1 },
  spark: { width: 84 },
  val: { minWidth: 62, textAlign: 'center', fontSize: 12, fontWeight: '800', color: colors.textSoft, backgroundColor: tint(0.07), borderRadius: 9, paddingVertical: 4, paddingHorizontal: 8, overflow: 'hidden' },
  play: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
  playGhost: { width: 28 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 11, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.65)' },
  chipOn: { backgroundColor: colors.cta, borderColor: colors.cta },
  chipText: { fontSize: 12.5, fontWeight: '700', color: colors.text },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: tint(0.07) },
  th: { paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.35)', borderTopWidth: 0 },
  thText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.9, color: colors.textSoft },
  colorTile: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  colorDot: { width: 12, height: 12, borderRadius: 4 },
  pill: { alignSelf: 'flex-start', fontSize: 11.5, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  pillTimed: { color: colors.accent2, backgroundColor: accentA(0.13) },
  pillTap: { color: '#5B4BB5', backgroundColor: 'rgba(98,80,214,0.12)' },
  cell: { fontSize: 13, fontWeight: '600', color: colors.textSoft },
  edit: { fontSize: 12.5, fontWeight: '700', color: colors.accent2, textAlign: 'right' },
  addRow: { paddingVertical: 14, alignItems: 'center', borderTopWidth: 1, borderTopColor: tint(0.07) },
  addText: { fontSize: 13.5, fontWeight: '800', color: colors.accent2 },
});
