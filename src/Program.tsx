import { useMemo } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { accentA, colors, gridSpan, gridTwo, lift, onBg, onBgSoft, tint } from './theme';
import { dateKey } from './store';
import { DERECE, DERSLER, ONEM, PROGRAM, SINAVLAR, UZAKTAN } from './dersProgrami';

// Kule "Program" sayfası (15.11): sınav takvimi (geri sayım) + haftalık ders programı + önem sırası. Veri program.ts (Rota ile aynı).
const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN_ADI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const KISA: Record<string, string> = { bbg: 'Bilg. Bil. Giriş', algo: 'Algoritma ve Prog. I', gir: 'Girişimcilik' };

const tarihOf = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const gunFarki = (a: string, b: string) => Math.round((tarihOf(a).getTime() - tarihOf(b).getTime()) / 86400000);
const kalanYazi = (g: number) => (g < 0 ? 'bitti' : g === 0 ? 'bugün' : g === 1 ? 'yarın' : `${g} gün`);

export function ProgramScreen({ wide = false }: { wide?: boolean }) {
  const today = dateKey(new Date());
  const bugunGun = new Date().getDay();
  const sinavlar = useMemo(() => [...SINAVLAR].sort((a, b) => (a.tarih + a.s).localeCompare(b.tarih + b.s)), []);
  const sira = sinavlar.find((x) => x.tarih >= today);
  const web = wide && Platform.OS === 'web';

  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      <View>
        <Text style={[s.h, onBg]}>Program</Text>
        <Text style={[s.hSub, onBgSoft]}>Sınavlar, haftalık dersler ve derslerin önem sırası</Text>
      </View>

      <View style={web ? gridTwo : { gap: 14 }}>
        {/* Sıradaki sınav */}
        {sira && (
          <View style={[s.card, lift, web && gridSpan, { flexDirection: 'row', alignItems: 'center', gap: 18 }]}>
            <View style={[s.big, { backgroundColor: DERSLER[sira.ders].renk }]}>
              <Text style={s.bigNum}>{Math.max(0, gunFarki(sira.tarih, today))}</Text>
              <Text style={s.bigLbl}>gün</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.kicker}>SIRADAKİ SINAV</Text>
              <Text style={s.nextAd}>{DERSLER[sira.ders].ad}</Text>
              <Text style={s.nextAlt}>
                {kalanYazi(gunFarki(sira.tarih, today)).toLocaleUpperCase('tr')} · {tarihOf(sira.tarih).getDate()} {AYLAR[tarihOf(sira.tarih).getMonth()]} {GUN_ADI[tarihOf(sira.tarih).getDay()]} · {sira.s}{sira.yer ? ` · ${sira.yer}` : ''}
              </Text>
            </View>
          </View>
        )}

        {/* Sınav takvimi */}
        <View style={[s.card, lift, !web && { marginTop: 0 }, web && { marginBottom: 16 }]}>
          <Text style={s.title}>Sınav takvimi</Text>
          {sinavlar.map((x, i) => {
            const d = DERSLER[x.ders];
            const g = gunFarki(x.tarih, today);
            const dt = tarihOf(x.tarih);
            return (
              <View key={i} style={[s.row, g < 0 && { opacity: 0.45 }]}>
                <View style={[s.dateBox, { backgroundColor: d.renk + '40' }]}>
                  <Text style={s.dateNum}>{dt.getDate()}</Text>
                  <Text style={s.dateAy}>{AYLAR[dt.getMonth()].slice(0, 3)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowAd}>{d.ad}</Text>
                  <Text style={s.rowAlt}>{GUN_ADI[dt.getDay()]} · {x.s} – {x.e}{x.yer ? ` · ${x.yer}` : ''}</Text>
                </View>
                <Text style={[s.kalan, g >= 0 && g <= 1 && { color: '#C94F56' }]}>{kalanYazi(g)}</Text>
              </View>
            );
          })}
        </View>

        {/* Önem sırası */}
        <View style={[s.card, lift, web && { marginBottom: 16 }]}>
          <Text style={s.title}>Önem sırası · çalışma payı</Text>
          <Text style={s.sub}>Bölüm ve yapay zeka hedefi, sınavın zorluğu ve eksiklerine göre. Plan kalan vize günlerini bu paylarla dağıtır.</Text>
          {ONEM.map((o) => {
            const d = DERSLER[o.ders];
            return (
              <View key={o.ders} style={s.onem}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={[s.dot, { backgroundColor: d.renk }]} />
                  <Text style={[s.rowAd, { flex: 1 }]}>{d.ad}</Text>
                  <View style={[s.badge, { backgroundColor: o.derece >= 4 ? colors.ink : o.derece === 3 ? accentA(0.35) : tint(0.1) }]}>
                    <Text style={[s.badgeT, o.derece >= 4 && { color: '#fff' }]}>{DERECE[o.derece]}</Text>
                  </View>
                </View>
                {o.pay !== undefined && <View style={s.barBg}><View style={[s.bar, { width: `${o.pay}%`, backgroundColor: d.renk }]} /></View>}
                <Text style={s.rowAlt}>{o.pay !== undefined ? `Vize haftası payı %${o.pay} · ` : 'Final dönemi · '}{o.neden}</Text>
              </View>
            );
          })}
        </View>

        {/* Haftalık ders programı */}
        <View style={[s.card, lift, web && gridSpan]}>
          <Text style={s.title}>Haftalık ders programı</Text>
          <View style={wide ? s.grid : { gap: 6 }}>
            {GUNLER.map((ad, i) => {
              const dersler = PROGRAM.filter((p) => p.gun === i + 1);
              const bugun = bugunGun === i + 1;
              return (
                <View key={ad} style={[wide ? s.gunCol : s.gunRow, bugun && s.bugun]}>
                  <Text style={s.gunAd}>{ad}{bugun ? ' · bugün' : ''}</Text>
                  {dersler.length === 0 && <Text style={s.bos}>Ders yok</Text>}
                  {dersler.map((p, k) => {
                    const d = DERSLER[p.ders];
                    return (
                      <View key={k} style={[s.ders, { borderLeftColor: d.renk }]}>
                        <Text style={s.dersSaat}>{p.s} – {p.e}</Text>
                        <Text style={s.dersAd}>{KISA[p.ders] ?? d.ad}</Text>
                        {(p.yer || p.not) && <Text style={s.dersAlt}>{[p.yer, p.not].filter(Boolean).join(' · ')}</Text>}
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
          <Text style={s.sub}>{UZAKTAN}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  h: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  hSub: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 10, marginBottom: 0 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, fontWeight: '500', color: colors.textSoft, lineHeight: 19 },
  kicker: { fontSize: 11, fontWeight: '900', color: colors.textSoft, letterSpacing: 1 },
  big: { width: 86, height: 86, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bigNum: { fontSize: 36, fontWeight: '900', color: '#fff', lineHeight: 40 },
  bigLbl: { fontSize: 12, fontWeight: '800', color: 'rgba(255,255,255,0.9)' },
  nextAd: { fontSize: 22, fontWeight: '900', color: colors.text },
  nextAlt: { fontSize: 14, fontWeight: '700', color: colors.accent2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 3 },
  dateBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dateNum: { fontSize: 18, fontWeight: '900', color: colors.text, lineHeight: 20 },
  dateAy: { fontSize: 11, fontWeight: '800', color: colors.textSoft },
  rowAd: { fontSize: 15, fontWeight: '800', color: colors.text },
  rowAlt: { fontSize: 13, color: colors.textSoft, lineHeight: 18 },
  kalan: { fontSize: 13, fontWeight: '900', color: colors.accent2 },
  onem: { gap: 6, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  dot: { width: 10, height: 10, borderRadius: 5 },
  badge: { borderRadius: 9, paddingHorizontal: 9, paddingVertical: 3 },
  badgeT: { fontSize: 12, fontWeight: '900', color: colors.text },
  barBg: { height: 8, borderRadius: 4, backgroundColor: tint(0.08), overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', gap: 10 },
  gunCol: { flex: 1, gap: 8, padding: 8, borderRadius: 14 },
  gunRow: { gap: 8, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 14 },
  bugun: { backgroundColor: accentA(0.16) },
  gunAd: { fontSize: 14, fontWeight: '900', color: colors.text },
  bos: { fontSize: 13, color: colors.textSoft, fontStyle: 'italic' },
  ders: { backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 10, padding: 9, borderLeftWidth: 5, gap: 2 },
  dersSaat: { fontSize: 12, fontWeight: '800', color: colors.textSoft },
  dersAd: { fontSize: 14, fontWeight: '800', color: colors.text },
  dersAlt: { fontSize: 12, color: colors.textSoft },
});
