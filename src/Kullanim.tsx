import { StyleSheet, Text, View } from 'react-native';
import { colors, lift, tint } from './theme';
import { addDays, dateKey, fmtMinutes, parseKey } from './store';
import { KullanimGun, useKullanim } from './sync';

// Kategori renkleri: görev paletinden; her satırda ad ve süre yazılı, renk tek başına anlam taşımaz.
const KAT: { ad: string; renk: string }[] = [
  { ad: 'Ders', renk: '#1BAF7A' },
  { ad: 'Proje', renk: '#2A78D6' },
  { ad: 'Oyun', renk: '#EB6834' },
  { ad: 'Sosyal', renk: '#E87BA4' },
  { ad: 'Video', renk: '#6250D6' },
  { ad: 'Diğer', renk: '#A9AFB8' },
];
const renkOf = (k: string) => KAT.find((x) => x.ad === k)?.renk ?? '#A9AFB8';
const key = (d: string) => 'd' + d.replace(/-/g, '');
const SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

function Bars({ g }: { g: KullanimGun }) {
  const items = KAT.map((k) => ({ ...k, m: g.kat?.[k.ad] ?? 0 })).filter((x) => x.m > 0);
  const max = Math.max(1, ...items.map((i) => i.m));
  return (
    <View style={{ gap: 7 }}>
      {items.map((i) => (
        <View key={i.ad} style={{ gap: 3 }}>
          <View style={s.row}>
            <Text style={s.name}>{i.ad}</Text>
            <Text style={s.name}>{fmtMinutes(i.m)}</Text>
          </View>
          <View style={s.track}>
            <View style={{ width: `${Math.max(3, (i.m / max) * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: i.renk }} />
          </View>
        </View>
      ))}
      {g.top?.length > 0 && (
        <Text style={s.top} numberOfLines={3}>
          {g.top.slice(0, 5).map((t) => `${t.a} ${fmtMinutes(t.m)}`).join(' · ')}
        </Text>
      )}
    </View>
  );
}

function Kaynak({ baslik, g }: { baslik: string; g?: KullanimGun }) {
  return (
    <View style={s.box}>
      <View style={s.row}>
        <Text style={s.sec}>{baslik}</Text>
        <Text style={s.sec}>{g ? fmtMinutes(g.toplam) : '—'}</Text>
      </View>
      {g && g.toplam > 0 ? <Bars g={g} /> : <Text style={s.sub}>Bu gün için kayıt yok.</Text>}
    </View>
  );
}

// Seçili günün bilgisayar + telefon kullanımı ve son 7 günün özeti (ders / oyun / sosyal+video).
export function KullanimCard({ sel }: { sel: string }) {
  const k = useKullanim();
  if (!k) return null;
  const pc = k.pc[key(sel)];
  const tel = k.tel[key(sel)];
  const bugun = dateKey(new Date());
  const hafta = Array.from({ length: 7 }, (_, i) => addDays(bugun, i - 6));
  const topla = (day: string, kat: string[]) =>
    [k.pc[key(day)], k.tel[key(day)]].reduce((a, g) => a + kat.reduce((b, c) => b + (g?.kat?.[c] ?? 0), 0), 0);
  const satir = hafta.map((d) => ({
    d,
    uretken: topla(d, ['Ders', 'Proje']),
    oyun: topla(d, ['Oyun']),
    eglence: topla(d, ['Sosyal', 'Video']),
  }));
  const max = Math.max(60, ...satir.map((x) => x.uretken + x.oyun + x.eglence));
  const bar = (m: number, renk: string) => (m > 0 ? <View style={{ flex: m, backgroundColor: renk, height: '100%' }} /> : null);
  return (
    <View style={[s.card, lift]}>
      <Text style={s.title}>Zamanım nereye gidiyor?</Text>
      <Kaynak baslik="Bilgisayar" g={pc} />
      <Kaynak baslik="Telefon" g={tel} />
      <Text style={[s.sec, { marginTop: 4 }]}>Son 7 gün</Text>
      {satir.map((x) => {
        const toplam = x.uretken + x.oyun + x.eglence;
        return (
          <View key={x.d} style={s.week}>
            <Text style={s.wd}>{SHORT[parseKey(x.d).getDay()]}</Text>
            <View style={s.weekTrack}>
              <View style={{ flexDirection: 'row', width: `${(toplam / max) * 100}%`, height: '100%', borderRadius: 4, overflow: 'hidden' }}>
                {bar(x.uretken, '#1BAF7A')}
                {bar(x.oyun, '#EB6834')}
                {bar(x.eglence, '#E87BA4')}
              </View>
            </View>
            <Text style={s.wv}>{toplam ? fmtMinutes(toplam) : '—'}</Text>
          </View>
        );
      })}
      <View style={s.legend}>
        {[['Ders+Proje', '#1BAF7A'], ['Oyun', '#EB6834'], ['Sosyal+Video', '#E87BA4']].map(([a, c]) => (
          <View key={a} style={s.li}><View style={[s.dot, { backgroundColor: c }]} /><Text style={s.lt}>{a}</Text></View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 12 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  box: { backgroundColor: 'rgba(255,255,255,0.45)', borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  sec: { fontSize: 14, fontWeight: '800', color: colors.text },
  name: { fontSize: 13, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.textSoft },
  top: { fontSize: 12, color: colors.textSoft, lineHeight: 17, marginTop: 2 },
  track: { height: 6, borderRadius: 3, backgroundColor: tint(0.10), overflow: 'hidden' },
  week: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wd: { width: 30, fontSize: 12, fontWeight: '700', color: colors.textSoft },
  weekTrack: { flex: 1, height: 12 },
  wv: { width: 70, textAlign: 'right', fontSize: 12, fontWeight: '800', color: colors.text },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  li: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  lt: { fontSize: 11, fontWeight: '700', color: colors.textSoft },
});
