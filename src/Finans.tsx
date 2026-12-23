import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, lift, onBg, onBgSoft, webHover } from './theme';
import { dateKey } from './store';
import { FinansAkis, FinansKart, useFinans } from './sync';
import { IconArrow, IconWallet } from './Icons';

// Finans: kart borçları, ödeme takvimi ve gelirler. Kökteki `finans` alanını harici bir betik yazar, uygulama yalnız okur.
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const KIRMIZI = '#C94F56';
const YESIL = '#1B9E6E';
const VURGU = '#E8A317';
const tarihOf = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const gunFark = (k: string, today: string) => Math.round((tarihOf(k).getTime() - tarihOf(today).getTime()) / 86400000);
const kalanYazi = (k: string, today: string) => { const g = gunFark(k, today); return g < 0 ? 'geçti' : g === 0 ? 'bugün' : g === 1 ? 'yarın' : `${g} gün`; };
const kisaTarih = (k: string) => { const d = tarihOf(k); return `${d.getDate()} ${AY[d.getMonth()]}`; };

// 38241.72 → "38.241,72"; tam sayıysa kuruşsuz
export const tl = (n: number, kurus = true) => {
  const neg = n < 0;
  const v = Math.abs(n);
  const tam = Math.floor(Math.round(v * 100) / 100);
  const k = Math.round((v - tam) * 100);
  const t = String(tam).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '−' : ''}${t}${kurus && k ? ',' + String(k).padStart(2, '0') : ''} TL`;
};

// Özet ekranındaki küçük kart: sıradaki ödeme
export function FinansKartMini({ onOpen }: { onOpen: () => void }) {
  const f = useFinans();
  const today = dateKey(new Date());
  if (!f) return null;
  const sira = f.akis.filter((x) => x.tur === 'odeme' && x.tarih >= today)[0];
  const toplam = f.kartlar.reduce((a, k) => a + k.guncel, 0);
  return (
    <Pressable onPress={onOpen} accessibilityLabel="Finans" style={({ hovered }: any) => [s.mini, lift, webHover, hovered && { transform: [{ translateY: -1 }] }]}>
      <View style={s.miniIcon}><IconWallet size={20} color="#fff" /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.kicker}>FİNANS · BORÇ {tl(toplam, false)}</Text>
        <Text style={s.miniAd} numberOfLines={1}>{sira ? `${sira.ad} ${tl(sira.tutar, false)}` : 'Yaklaşan ödeme yok'}</Text>
        {!!sira && <Text style={s.alt} numberOfLines={1}>{kisaTarih(sira.tarih)} · {kalanYazi(sira.tarih, today)}{sira.tahmini ? ' · tahmini' : ''}</Text>}
      </View>
      <IconArrow size={16} color={colors.accent2} />
    </Pressable>
  );
}

export function FinansScreen({ wide = false }: { wide?: boolean }) {
  const f = useFinans();
  const today = dateKey(new Date());
  if (!f) {
    return (
      <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
        <Text style={[s.h, onBg]}>Finans</Text>
        <Text style={[s.hSub, onBgSoft]}>Henüz veri yok. Bilgisayardan scripts/finans.py ile yazılır.</Text>
      </ScrollView>
    );
  }
  const toplam = f.kartlar.reduce((a, k) => a + k.guncel, 0);
  const gelecek = f.kartlar.reduce((a, k) => a + k.gelecek, 0);
  const nakit = f.hesaplar.reduce((a, h) => a + h.bakiye, 0);
  const akis = [...f.akis].filter((x) => x.tarih >= today).sort((a, b) => a.tarih.localeCompare(b.tarih) || (a.tur === 'giris' ? -1 : 1));
  const asgariTop = akis.filter((x) => x.tur === 'odeme').reduce((a, x) => a + x.tutar, 0);
  const girisTop = akis.filter((x) => x.tur === 'giris').reduce((a, x) => a + x.tutar, 0);
  const sonOdeme = akis.filter((x) => x.tur === 'odeme').slice(-1)[0];
  const bursAy = f.burslar.reduce((a, b) => a + b.tutar, 0);
  const bursKesin = f.burslar.filter((b) => b.kesin).reduce((a, b) => a + b.tutar, 0);
  const faizli = f.kartlar.filter((k) => k.ekstreKalan > 0);

  // Cepte kalan: bugünkü bakiyeden başlar, burs gelince artar, asgari ödenince azalır
  let cep = nakit;
  const satirlar = akis.map((x) => { cep += x.tur === 'giris' ? x.tutar : -x.tutar; return { x, cep }; });

  const kpi = (ad: string, deger: string, alt: string, renk: string) => (
    <View style={[s.kpi, lift, wide && { flexBasis: 220 }]} key={ad}>
      <View style={[s.kpiBar, { backgroundColor: renk }]} />
      <Text style={s.kpiAd}>{ad}</Text>
      <Text style={s.kpiDeger}>{deger}</Text>
      <Text style={s.kpiAlt}>{alt}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      <View>
        <Text style={[s.h, onBg]}>Finans</Text>
        <Text style={[s.hSub, onBgSoft]}>Son okuma {kisaTarih(f.guncelleme)} · banka uygulamalarından</Text>
      </View>

      <View style={s.kpiRow}>
        {kpi('Toplam kart borcu', tl(toplam), `${f.kartlar.length} kart · şu anki borç`, KIRMIZI)}
        {kpi('Asgari ödemeler', tl(asgariTop, false), sonOdeme ? `${kisaTarih(sonOdeme.tarih)} tarihine kadar · tahmini` : 'yaklaşan yok', VURGU)}
        {kpi('Gelecek burslar', tl(girisTop, false), sonOdeme ? `aynı tarihe kadar · ayda ${tl(bursAy, false)}` : '', YESIL)}
        {kpi('Hesaplardaki para', tl(nakit), f.hesaplar.map((h) => `${h.banka} ${tl(h.bakiye, false)}`).join(' · '), '#2A78D6')}
      </View>

      {faizli.map((k) => (
        <View key={k.id} style={[s.uyari, lift]}>
          <Text style={s.uyariBas}>Faiz işliyor: {k.banka} · {tl(k.ekstreKalan)}</Text>
          <Text style={s.uyariAlt}>Geçen ekstreden kalan borç. Ödemek zorunlu değil (asgari ödendi) ama kapatılana kadar her ay faiz ekleniyor; para olunca önce bunu kapat.</Text>
        </View>
      ))}

      <View style={wide ? s.cols : { gap: 14 }}>
        <View style={[s.card, lift, wide && { flex: 1.15 }]}>
          <Text style={s.cardH}>Ödeme takvimi</Text>
          <Text style={s.cardSub}>Yeşil burs girişi, kırmızı asgari ödeme. Sağdaki sayı o günden sonra cepte kalan.</Text>
          {satirlar.map(({ x, cep: c }, i) => <AkisSatir key={i} x={x} cep={c} today={today} />)}
          {!satirlar.length && <Text style={s.alt}>Yaklaşan ödeme yok.</Text>}
        </View>

        <View style={[{ gap: 14 }, wide && { flex: 1 }]}>
          <View style={[s.card, lift]}>
            <Text style={s.cardH}>Burslar</Text>
            <Text style={s.cardSub}>Garanti hesabına her ay gelenler</Text>
            {f.burslar.map((b) => (
              <View key={b.ad} style={s.bursRow}>
                <View style={[s.dot, { backgroundColor: b.kesin ? YESIL : '#9AA8A1' }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.satirBas}>{b.ad}</Text>
                  <Text style={s.alt}>{b.gun.includes('–') ? `Her ay ${b.gun} arası` : `Her ay ${b.gun}. gün`}{b.kesin ? '' : ' · burs olduğu kesin değil'}</Text>
                </View>
                <Text style={[s.tutar, { color: YESIL }]}>+{tl(b.tutar, false)}</Text>
              </View>
            ))}
            <View style={s.toplamRow}>
              <Text style={s.satirBas}>Aylık toplam</Text>
              <Text style={s.toplam}>{tl(bursAy, false)}</Text>
            </View>
            {bursKesin !== bursAy && <Text style={s.alt}>Yalnız açıklamasında "burs" yazanlar: {tl(bursKesin, false)}</Text>}
          </View>
          {!!f.notlar?.length && (
            <View style={[s.card, lift]}>
              <Text style={s.cardH}>Bilmen gerekenler</Text>
              {f.notlar.map((n, i) => <Text key={i} style={s.not}>• {n}</Text>)}
            </View>
          )}
        </View>
      </View>

      <Text style={[s.bolum, onBg]}>Kartlar</Text>
      <View style={wide ? s.grid : { gap: 14 }}>
        {[...f.kartlar].sort((a, b) => a.sonOdeme.localeCompare(b.sonOdeme)).map((k) => <KartKutu key={k.id} k={k} today={today} wide={wide} />)}
      </View>
      {gelecek > 0 && <Text style={[s.dipnot, onBgSoft]}>İleriki aylara düşecek taksitler: {tl(gelecek)} (sonraki ekstrelere eklenecek)</Text>}
    </ScrollView>
  );
}

function AkisSatir({ x, cep, today }: { x: FinansAkis; cep: number; today: string }) {
  const d = tarihOf(x.tarih);
  const giris = x.tur === 'giris';
  const renk = giris ? YESIL : KIRMIZI;
  return (
    <View style={s.akis}>
      <View style={[s.dateBox, { backgroundColor: giris ? 'rgba(27,158,110,0.14)' : 'rgba(201,79,86,0.14)' }]}>
        <Text style={[s.dateNum, { color: renk }]}>{d.getDate()}</Text>
        <Text style={[s.dateAy, { color: renk }]}>{AY[d.getMonth()]}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.satirBas} numberOfLines={1}>{x.ad}</Text>
        <Text style={s.alt} numberOfLines={2}>
          {GUN[d.getDay()]} · {kalanYazi(x.tarih, today)}{x.tahmini ? ' · tahmini' : ''}{x.tam ? ` · ekstrenin tamamı ~${tl(x.tam, false)}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[s.tutar, { color: renk }]}>{giris ? '+' : '−'}{tl(x.tutar, false)}</Text>
        <Text style={[s.cep, cep < 0 && { color: KIRMIZI }]}>cep {tl(cep, false)}</Text>
      </View>
    </View>
  );
}

function KartKutu({ k, today, wide }: { k: FinansKart; today: string; wide: boolean }) {
  const kullanilan = k.limit ? k.limit - k.kullanilabilir : 0;
  const oran = k.limit ? Math.min(1, kullanilan / k.limit) : 0;
  const yakin = gunFark(k.sonOdeme, today) <= 10;
  return (
    <View style={[s.card, lift, wide && s.cardWide]}>
      <View style={s.kartTop}>
        <View style={[s.kartRenk, { backgroundColor: k.renk || VURGU }]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.kartAd}>{k.banka}</Text>
          <Text style={s.alt}>{k.kart}</Text>
        </View>
        <Text style={[s.kalan, yakin && s.kalanYakin]}>son ödeme {kalanYazi(k.sonOdeme, today)}</Text>
      </View>
      <Text style={s.buyuk}>{tl(k.guncel)}</Text>
      <Text style={s.alt}>şu anki borç</Text>
      {k.limit > 0 && (
        <View style={{ gap: 4 }}>
          <View style={s.bar}><View style={[s.barDolu, { width: `${oran * 100}%`, backgroundColor: oran > 0.85 ? KIRMIZI : k.renk || VURGU }]} /></View>
          <Text style={s.alt}>Limit {tl(k.limit, false)} · kullanılabilir {tl(k.kullanilabilir)}</Text>
        </View>
      )}
      {!k.limit && <Text style={s.alt}>Kullanılabilir limit {tl(k.kullanilabilir)}</Text>}
      <Satir ad="Ekstre kesimi" deger={kisaTarih(k.kesim) + (k.kesim === today ? ' (bugün)' : '')} />
      <Satir ad="Son ödeme" deger={`${kisaTarih(k.sonOdeme)} · ${GUN[tarihOf(k.sonOdeme).getDay()]}`} vurgu />
      <Satir ad={`Ekstre${k.tahmini ? ' (tahmini)' : ''}`} deger={`~${tl(k.ekstre, false)}`} />
      <Satir ad={`Asgari${k.tahmini ? ' (tahmini)' : ''}`} deger={`~${tl(k.asgari, false)}`} vurgu />
      <Satir ad="Geçen ekstreden kalan" deger={k.ekstreKalan ? tl(k.ekstreKalan) + ' · faiz işliyor' : 'Yok, ödenmiş'} kirmizi={k.ekstreKalan > 0} />
      {k.gelecek > 0 && <Satir ad={`İleriki taksitler${k.gelecekTahmini ? ' (tahmini)' : ''}`} deger={tl(k.gelecek)} />}
      {!!k.not && <Text style={s.not}>{k.not}</Text>}
    </View>
  );
}

function Satir({ ad, deger, vurgu, kirmizi }: { ad: string; deger: string; vurgu?: boolean; kirmizi?: boolean }) {
  return (
    <View style={s.satir}>
      <Text style={s.satirAd}>{ad}</Text>
      <Text style={[s.satirD, vurgu && { fontWeight: '800' }, kirmizi && { color: KIRMIZI }]}>{deger}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  h: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  hSub: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  bolum: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  dipnot: { fontSize: 13, fontWeight: '600' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpi: { flexGrow: 1, flexBasis: 150, backgroundColor: colors.card, borderRadius: 20, padding: 14, gap: 2, overflow: 'hidden' },
  kpiBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  kpiAd: { fontSize: 11, fontWeight: '800', color: colors.textSoft, letterSpacing: 0.6, textTransform: 'uppercase' },
  kpiDeger: { fontSize: 22, fontWeight: '900', color: colors.text, letterSpacing: -0.5, marginTop: 2 },
  kpiAlt: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  uyari: { backgroundColor: 'rgba(201,79,86,0.92)', borderRadius: 18, padding: 14, gap: 3 },
  uyariBas: { fontSize: 15, fontWeight: '800', color: '#fff' },
  uyariAlt: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.9)', lineHeight: 18 },
  cols: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 10 },
  cardWide: { flexBasis: 340, flexGrow: 1, maxWidth: 520 },
  cardH: { fontSize: 18, fontWeight: '800', color: colors.text },
  cardSub: { fontSize: 12.5, fontWeight: '600', color: colors.textSoft, marginTop: -6 },
  akis: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dateNum: { fontSize: 18, fontWeight: '900', lineHeight: 21 },
  dateAy: { fontSize: 11, fontWeight: '800' },
  satirBas: { fontSize: 15, fontWeight: '800', color: colors.text },
  alt: { fontSize: 12.5, fontWeight: '600', color: colors.textSoft },
  tutar: { fontSize: 15, fontWeight: '900' },
  cep: { fontSize: 11.5, fontWeight: '700', color: colors.textSoft, marginTop: 1 },
  bursRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  toplamRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.08)', paddingTop: 10 },
  toplam: { fontSize: 18, fontWeight: '900', color: YESIL },
  not: { fontSize: 13, fontWeight: '600', color: colors.text, lineHeight: 19 },
  kartTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kartRenk: { width: 10, height: 40, borderRadius: 5 },
  kartAd: { fontSize: 17, fontWeight: '800', color: colors.text },
  kalan: { fontSize: 12, fontWeight: '800', color: colors.accent2, backgroundColor: 'rgba(0,0,0,0.06)', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden' },
  kalanYakin: { color: '#fff', backgroundColor: KIRMIZI },
  buyuk: { fontSize: 28, fontWeight: '900', color: colors.text, letterSpacing: -0.6, marginBottom: -8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.08)', overflow: 'hidden' },
  barDolu: { height: 8, borderRadius: 4 },
  satir: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  satirAd: { fontSize: 13, fontWeight: '700', color: colors.textSoft },
  satirD: { fontSize: 13.5, fontWeight: '600', color: colors.text, textAlign: 'right', flexShrink: 1 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 20, padding: 12 },
  miniIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: KIRMIZI, alignItems: 'center', justifyContent: 'center' },
  miniAd: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 1 },
  kicker: { fontSize: 10.5, fontWeight: '800', color: colors.textSoft, letterSpacing: 0.8 },
});
