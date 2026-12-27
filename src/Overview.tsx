import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { accentA, colors, IMPORTANT, lift, onBg, onBgSoft, tint, webHover } from './theme';
import { addDays, dateKey, dayMinutes, fmtMinutes, gunGorevleri, parseKey, setDone, setUndone, startDers, useStore } from './store';
import { PlanBlock, useKullanim, usePlan } from './sync';
import { DayBars, FadeIn, Gauge, MiniBars, useCountUp } from './Anim';
import { BriefCard, useGrouped } from './Mesaj';
import { BiletKart } from './Biletler';
import { FinansKartMini } from './Finans';
import { IconArrow, IconCheck, IconClock, IconFlame, IconGear, IconList, IconPlay, IconSun } from './Icons';

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MON3 = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const RANGES = [7, 30, 90] as const;
const STUDY_KINDS = ['calisma', 'ing', 'ai'];
const KIND_COLOR: Record<string, string> = { okul: '#2A78D6', calisma: colors.accent, ing: '#1BAF7A', ai: '#6250D6', sinav: IMPORTANT, namaz: '#EB6834', spor: '#E87BA4', kitap: '#6250D6' };

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const endMin = (b: PlanBlock) => (toMin(b.e) <= toMin(b.s) ? 1440 : toMin(b.e));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
// Uzun aralıkta mini grafik okunaklı kalsın: en fazla 30 çubuk
const bucket = (v: number[], n = 30) => {
  if (v.length <= n) return v;
  const size = Math.ceil(v.length / n);
  const out: number[] = [];
  for (let i = 0; i < v.length; i += size) out.push(sum(v.slice(i, i + size)));
  return out;
};
const ukey = (k: string) => 'd' + k.replace(/-/g, '');

function Kpi({ label, num, fmt, sub, cur, prev, goodUp, color, bars, delay }: { label: string; num: number; fmt: (n: number) => string; sub: string; cur: number; prev: number; goodUp: boolean; color: string; bars: number[]; delay: number }) {
  const v = useCountUp(num, 1000, delay);
  const pct = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null;
  const good = pct === null ? true : goodUp ? pct >= 0 : pct <= 0;
  return (
    <FadeIn delay={delay}>
      <View style={[s.kpi, lift]}>
        <View style={s.kpiTop}>
          <View style={[s.kpiDot, { backgroundColor: color }]} />
          <Text style={s.kpiLabel} numberOfLines={1}>{label}</Text>
          {pct !== null && (
            <Text style={[s.delta, good ? s.deltaGood : s.deltaBad]}>{pct > 0 ? '↑' : pct < 0 ? '↓' : ''} %{Math.abs(pct)}</Text>
          )}
        </View>
        <Text style={s.kpiVal} numberOfLines={1}>{fmt(Math.round(v))}</Text>
        <Text style={s.kpiSub} numberOfLines={1}>{sub}</Text>
        <MiniBars values={bars} color={color} height={42} />
      </View>
    </FadeIn>
  );
}

export function OverviewScreen({ wide = false, onOpenDay, onOpenTickets, onOpenFinans, onOpenMessages, onOpenSettings }: { wide?: boolean; onOpenDay: () => void; onOpenTickets: () => void; onOpenFinans: () => void; onOpenMessages: (cat: string) => void; onOpenSettings: () => void }) {
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  const ders = useStore((st) => st.ders);
  const plan = usePlan();
  const kul = useKullanim();
  const { pending } = useGrouped();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const today = dateKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // Seçili aralık ve bir önceki eşit aralık
  const data = useMemo(() => {
    const keys = Array.from({ length: range * 2 }, (_, i) => addDays(today, i - range * 2 + 1));
    const study = keys.map((k) => dayMinutes(logs, k));
    const done = keys.map((k) => Object.keys(logs[k] ?? {}).length);
    const ekran = keys.map((k) => (kul?.pc[ukey(k)]?.toplam ?? 0) + (kul?.tel[ukey(k)]?.toplam ?? 0));
    const sosyal = keys.map((k) => ['Sosyal', 'Video'].reduce((a, c) => a + (kul?.pc[ukey(k)]?.kat?.[c] ?? 0) + (kul?.tel[ukey(k)]?.kat?.[c] ?? 0), 0));
    const split = (a: number[]) => ({ prev: a.slice(0, range), cur: a.slice(range) });
    const hasDay = (k: string) => !!(kul?.pc[ukey(k)] || kul?.tel[ukey(k)]);
    const curKeys = keys.slice(range);
    const ekranDays = Math.max(1, curKeys.filter(hasDay).length);
    const prevDays = Math.max(1, keys.slice(0, range).filter(hasDay).length);
    return { keys: curKeys, study: split(study), done: split(done), ekran: split(ekran), sosyal: split(sosyal), ekranDays, prevDays };
  }, [range, today, logs, kul]);

  const labels = data.keys.map((k) => {
    const d = parseKey(k);
    return range === 7 ? SHORT[d.getDay()] : `${d.getDate()} ${MON3[d.getMonth()]}`;
  });

  // Günün planı
  const blocks = useMemo(() => [...(plan?.days[today] ?? [])].sort((a, b) => toMin(a.s) - toMin(b.s)), [plan, today]);
  const cur = blocks.findIndex((b) => nowMin >= toMin(b.s) && nowMin < endMin(b));
  const nxt = cur < 0 ? blocks.findIndex((b) => toMin(b.s) > nowMin) : -1;
  const left = blocks.filter((b) => endMin(b) > nowMin).length;

  // Haftalık hedef: plandaki çalışma blokları (Pzt–Paz) / yapılan
  const week = useMemo(() => {
    const d = parseKey(today);
    const mon = addDays(today, -((d.getDay() + 6) % 7));
    const ks = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    const planned = sum(ks.map((k) => sum((plan?.days[k] ?? []).filter((b) => STUDY_KINDS.includes(b.k)).map((b) => endMin(b) - toMin(b.s)))));
    const done = sum(ks.map((k) => dayMinutes(logs, k)));
    const best = Math.max(0, ...ks.map((k) => dayMinutes(logs, k)));
    let streak = 0;
    let x = logs[today] ? today : addDays(today, -1);
    while (logs[x]) { streak += 1; x = addDays(x, -1); }
    return { target: planned || 1200, planned: !!planned, done, best, streak };
  }, [plan, logs, today]);

  // Bugünün görevleri
  const day = logs[today] ?? {};
  const list = gunGorevleri(tasks, today, logs);
  const doneN = list.filter((t) => t.id in day).length;

  const dersMin = ders?.on ? Math.max(0, Math.round((now.getTime() - ders.start) / 60000)) : 0;
  const dt = parseKey(today);
  const pctW = useCountUp(Math.round(Math.min(1, week.done / week.target) * 100), 1300, 150);

  const kpis = [
    <Kpi key="a" delay={60} label="Çalışma" num={sum(data.study.cur)} fmt={fmtMinutes} sub={`son ${range} gün · bugün ${fmtMinutes(dayMinutes(logs, today))}`} cur={sum(data.study.cur)} prev={sum(data.study.prev)} goodUp color={colors.accent} bars={bucket(data.study.cur)} />,
    <Kpi key="b" delay={130} label="Tamamlanan" num={sum(data.done.cur)} fmt={(n) => `${n}`} sub={`görev · bugün ${doneN}/${list.length}`} cur={sum(data.done.cur)} prev={sum(data.done.prev)} goodUp color="#2A78D6" bars={bucket(data.done.cur)} />,
    <Kpi key="c" delay={200} label={wide ? 'Ekran süresi' : 'Ekran'} num={Math.round(sum(data.ekran.cur) / data.ekranDays)} fmt={fmtMinutes} sub="günlük ortalama · PC + telefon" cur={sum(data.ekran.cur) / data.ekranDays} prev={sum(data.ekran.prev) / data.prevDays} goodUp={false} color="#6250D6" bars={bucket(data.ekran.cur)} />,
    <Kpi key="d" delay={270} label={wide ? 'Sosyal + video' : 'Sosyal'} num={Math.round(sum(data.sosyal.cur) / data.ekranDays)} fmt={fmtMinutes} sub="günlük ortalama · azalsın" cur={sum(data.sosyal.cur) / data.ekranDays} prev={sum(data.sosyal.prev) / data.prevDays} goodUp={false} color="#EB6834" bars={bucket(data.sosyal.cur)} />,
  ];

  const header = (
    <View style={s.head}>
      <View style={{ flex: 1, minWidth: 240, gap: 6 }}>
        {!wide && (
          <Pressable onPress={onOpenSettings} accessibilityLabel="Ayarlar" style={s.gear}>
            <IconGear size={18} color={colors.text} />
          </Pressable>
        )}
        <View style={s.datePill}>
          <IconSun size={13} color={colors.accent2} />
          <Text style={s.datePillText}>{dt.getDate()} {MONTHS[dt.getMonth()]} · {DAYS[dt.getDay()]}</Text>
        </View>
        <Text style={[s.h1, onBg]}>Bugün</Text>
        <Text style={[s.sub, onBgSoft]}>{!blocks.length ? 'Bugün için plan yok' : left ? `Bugün planda ${left} blok kaldı` : 'Bugünün planı tamam'}{pending ? ` · ${pending} bekleyen mesaj` : ''}</Text>
      </View>
      <View style={[s.headRight, !wide && { width: '100%' }]}>
        <Pressable onPress={() => (ders?.on ? onOpenDay() : startDers())} style={({ hovered }: any) => [s.cta, !wide && { flexGrow: 1, justifyContent: 'center' }, webHover, hovered && { transform: [{ translateY: -1 }] }]}>
          {ders?.on ? <IconClock size={15} color="#fff" /> : <IconPlay size={13} color="#fff" />}
          <Text style={s.ctaText}>{ders?.on ? `Çalışılıyor · ${fmtMinutes(dersMin)}` : 'Çalışmaya başla'}</Text>
        </Pressable>
      </View>
    </View>
  );

  const chart = (
    <FadeIn delay={260}>
      <View style={[s.card, lift]}>
        <View style={s.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Günlük çalışma</Text>
            <Text style={s.sub}>Son {range} gün · toplam {fmtMinutes(sum(data.study.cur))} · üzerine gel, günü gör</Text>
          </View>
        </View>
        <DayBars key={range} values={data.study.cur} labels={labels} color={colors.accent} height={wide ? 230 : 170} fmt={(n) => (n >= 60 ? `${Math.round((n / 60) * 10) / 10} sa` : `${n} dk`)} />
      </View>
    </FadeIn>
  );

  const goal = (
    <FadeIn delay={340}>
      <View style={[s.card, lift, { alignItems: 'center' }]}>
        <View style={[s.cardHead, { alignSelf: 'stretch' }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Haftalık hedef</Text>
            <Text style={s.sub}>{week.planned ? 'Plandaki çalışma saatlerine göre' : 'Varsayılan hedef 20 saat'}</Text>
          </View>
          <View style={[s.badge, { backgroundColor: accentA(0.14) }]}>
            <Text style={[s.badgeText, { color: colors.accent2 }]}>Bu hafta</Text>
          </View>
        </View>
        <Gauge value={week.done / week.target} color={colors.accent} size={wide ? 240 : 220}>
          <Text style={s.gaugeVal}>%{Math.round(pctW)}</Text>
          <Text style={s.sub}>{fmtMinutes(week.done)} / {fmtMinutes(week.target)}</Text>
        </Gauge>
        <View style={s.miniStats}>
          <View style={s.ms}><Text style={s.msVal}>{fmtMinutes(dayMinutes(logs, today))}</Text><Text style={s.msLbl}>Bugün</Text></View>
          <View style={s.ms}><Text style={s.msVal}>{fmtMinutes(week.best)}</Text><Text style={s.msLbl}>En iyi gün</Text></View>
          <View style={s.ms}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <IconFlame size={14} color="#EB6834" />
              <Text style={s.msVal}>{week.streak} gün</Text>
            </View>
            <Text style={s.msLbl}>Seri</Text>
          </View>
        </View>
      </View>
    </FadeIn>
  );

  const planCard = (
    <FadeIn delay={420}>
      <View style={[s.card, lift]}>
        <View style={s.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Bugünün planı</Text>
            <Text style={s.sub}>{blocks.length ? `${blocks.length} blok` : 'Bugün için plan yok'}</Text>
          </View>
          <Pressable onPress={onOpenDay} style={s.linkBtn}><Text style={s.linkText}>Ayrıntı</Text><IconArrow size={12} color={colors.accent2} /></Pressable>
        </View>
        <View style={{ gap: 2 }}>
          {blocks.map((b, i) => {
            const c = KIND_COLOR[b.k] ?? '#9AA7A0';
            const on = i === cur;
            const past = endMin(b) <= nowMin;
            return (
              <View key={i} style={[s.pRow, past && { opacity: 0.76 }, on && { backgroundColor: 'rgba(255,255,255,0.7)', borderColor: c }]}>
                <Text style={s.pTime}>{b.s}</Text>
                <View style={s.pRail}>
                  <View style={[s.pDot, { backgroundColor: c }, on && { transform: [{ scale: 1.35 }] }]} />
                  {i < blocks.length - 1 && <View style={s.pLine} />}
                </View>
                <Text style={[s.pName, !KIND_COLOR[b.k] && { color: colors.textSoft, fontWeight: '600' }]} numberOfLines={1}>{b.t}</Text>
                {on && <Text style={[s.tag, { backgroundColor: c }]}>ŞİMDİ</Text>}
                {i === nxt && <Text style={[s.tag, { backgroundColor: '#7D8B84' }]}>SIRADA</Text>}
              </View>
            );
          })}
        </View>
      </View>
    </FadeIn>
  );

  const taskCard = (
    <FadeIn delay={500}>
      <View style={[s.card, lift]}>
        <View style={s.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Bugünün görevleri</Text>
            <Text style={s.sub}>{list.length ? `${doneN} / ${list.length} tamam` : 'Görev yok'}</Text>
          </View>
          <IconList size={18} color={colors.textSoft} />
        </View>
        <View style={s.track}><View style={[s.fill, { width: `${list.length ? (doneN / list.length) * 100 : 0}%` }]} /></View>
        {list.map((t) => {
          const on = t.id in day;
          return (
            <Pressable
              key={t.id}
              onPress={() => (t.kind === 'tap' ? (on ? setUndone(today, t.id) : setDone(today, t.id, 0)) : onOpenDay())}
              style={({ hovered }: any) => [s.tRow, webHover, hovered && { backgroundColor: 'rgba(255,255,255,0.55)' }]}
            >
              <View style={[s.tCheck, { borderColor: t.color }, on && { backgroundColor: t.color }]}>{on && <IconCheck size={12} color="#fff" />}</View>
              <Text style={[s.tName, on && { color: colors.textSoft, textDecorationLine: 'line-through' }]} numberOfLines={1}>{t.name}</Text>
              <Text style={s.tVal}>{on && t.kind === 'timed' ? fmtMinutes(day[t.id]) : t.kind === 'timed' ? 'süreli' : ''}</Text>
            </Pressable>
          );
        })}
      </View>
    </FadeIn>
  );

  const brief = (
    <FadeIn delay={300}>
      <BriefCard onOpen={onOpenMessages} />
    </FadeIn>
  );

  const web = Platform.OS === 'web';
  const { width } = useWindowDimensions();
  const cw = width - 248 - 42 - 56; // yan menü, boşluklar ve iç kenar payı düşülür
  const g4 = grid(cw >= 1040 ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))');
  const pair = wide && web && cw >= 670 ? grid('repeat(2, minmax(0, 1fr))') : { gap: 14 };
  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      {header}
      <View style={pair}>{planCard}{taskCard}</View>
      {brief}
      <BiletKart onOpen={onOpenTickets} />
      <FinansKartMini onOpen={onOpenFinans} />
      <View style={[s.headRight, { justifyContent: 'space-between', marginTop: 10 }]}>
        <Text style={[s.cardTitle, onBg]}>Çalışma ve ekran süresi</Text>
        <View style={s.seg}>
          {RANGES.map((r) => (
            <Pressable key={r} onPress={() => setRange(r)} style={[s.segBtn, range === r && s.segOn]}>
              <Text style={[s.segText, range === r && { color: '#fff' }]}>{r} gün</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={wide && web ? g4 : s.kpiPhone}>{kpis.map((k) => (wide ? k : <View key={k.key} style={{ flexBasis: '47%', flexGrow: 1 }}>{k}</View>))}</View>
      <View style={pair}>{chart}{goal}</View>
    </ScrollView>
  );
}

// Web ızgarası: içerik genişliğine göre sütun sayısı
const grid = (cols: string) => ({ display: 'grid', gridTemplateColumns: cols, gap: 16, alignItems: 'start' }) as object;

const readable = { textShadowColor: 'rgba(255,255,255,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 4 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  gear: { position: 'absolute', right: 0, top: 0, width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', zIndex: 2 },
  datePill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  datePillText: { fontSize: 12, fontWeight: '700', color: colors.accent2 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  sub: { ...readable, fontSize: 13, fontWeight: '700', color: colors.textSoft, marginTop: 2 },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 14, padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  segBtn: { paddingVertical: 7, paddingHorizontal: 13, borderRadius: 10 },
  segOn: { backgroundColor: colors.cta },
  segText: { fontSize: 13, fontWeight: '700', color: colors.textSoft },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cta, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 16 },
  ctaText: { color: '#fff', fontSize: 13, fontWeight: '800' },

  kpiPhone: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },

  kpi: { backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 3 },
  kpiTop: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  kpiDot: { width: 9, height: 9, borderRadius: 3 },
  kpiLabel: { ...readable, flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.textSoft },
  delta: { fontSize: 11, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 7, overflow: 'hidden' },
  deltaGood: { color: '#1F7A55', backgroundColor: 'rgba(31,160,100,0.14)' },
  deltaBad: { color: '#B5413A', backgroundColor: 'rgba(214,72,60,0.12)' },
  kpiVal: { ...readable, fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  kpiSub: { ...readable, fontSize: 12.5, fontWeight: '700', color: colors.textSoft, marginBottom: 10 },

  card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { ...readable, fontSize: 17, fontWeight: '800', color: colors.text },
  badge: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 11, paddingVertical: 6, paddingHorizontal: 10 },
  linkText: { fontSize: 12, fontWeight: '800', color: colors.accent2 },

  gaugeVal: { ...readable, fontSize: 34, fontWeight: '800', color: colors.text, letterSpacing: -1 },
  miniStats: { flexDirection: 'row', alignSelf: 'stretch', gap: 8, marginTop: 6 },
  ms: { flex: 1, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 14, paddingVertical: 10, alignItems: 'center', gap: 2 },
  msVal: { ...readable, fontSize: 14, fontWeight: '800', color: colors.text },
  msLbl: { ...readable, fontSize: 11, fontWeight: '600', color: colors.textSoft },

  pRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  pTime: { ...readable, width: 42, fontSize: 12.5, fontWeight: '700', color: colors.text },
  pRail: { width: 12, alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' },
  pDot: { width: 9, height: 9, borderRadius: 5, zIndex: 1 },
  pLine: { position: 'absolute', top: '50%', bottom: -14, width: 1.5, backgroundColor: tint(0.16) },
  pName: { ...readable, flex: 1, fontSize: 13.5, fontWeight: '700', color: colors.text },
  tag: { fontSize: 9.5, fontWeight: '900', color: '#fff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },

  track: { height: 6, borderRadius: 3, backgroundColor: tint(0.12), overflow: 'hidden', marginBottom: 2 },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
  tRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 6, borderRadius: 12 },
  tCheck: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tName: { ...readable, flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  tVal: { ...readable, fontSize: 12, fontWeight: '700', color: colors.textSoft },
});
