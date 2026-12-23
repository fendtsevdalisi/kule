import { useMemo, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { accentA, colors, lift, onBg, onBgSoft, webHover } from './theme';
import { dateKey } from './store';
import { useBackClose } from './back';
import { Bilet, useBiletler } from './sync';
import { IconArrow, IconTicket } from './Icons';

// Etkinlik biletleri (11.12): kayıt yapılan etkinliklerin giriş QR'ı, yeri, saati ve getirilecekleri.
// Kökteki `biletler` alanını harici bir betik yazar, uygulama yalnız okur.
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const VURGU = '#6250D6';
const tarihOf = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const sonGun = (b: Bilet) => b.bitis || b.tarih;
const kalan = (b: Bilet, today: string) => {
  if (b.tarih <= today && sonGun(b) >= today) return 'bugün';
  const g = Math.round((tarihOf(b.tarih).getTime() - tarihOf(today).getTime()) / 86400000);
  return g < 0 ? 'bitti' : g === 1 ? 'yarın' : `${g} gün`;
};
const saat = (b: Bilet) => (b.e ? `${b.s} – ${b.e}` : b.s);
const sirala = (l: Bilet[]) => [...l].sort((a, b) => (a.tarih + a.s).localeCompare(b.tarih + b.s));

// QR, bilgisayarda hesaplanan 0/1 matrisinden çizilir: resim yüklenmez, büyütülünce bozulmaz
function Qr({ m, size }: { m: string; size: number }) {
  const { n, d } = useMemo(() => {
    const rows = m.split('/');
    let p = '';
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x += 1) if (r[x] === '1') p += `M${x} ${y}h1v1h-1z`; });
    return { n: rows.length, d: p };
  }, [m]);
  return (
    <Svg width={size} height={size} viewBox={`-4 -4 ${n + 8} ${n + 8}`}>
      <Rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#fff" />
      <Path d={d} fill="#000" />
    </Svg>
  );
}

// Özet ekranındaki küçük kart: sıradaki etkinlik
export function BiletKart({ onOpen }: { onOpen: () => void }) {
  const today = dateKey(new Date());
  const list = sirala(useBiletler().filter((b) => sonGun(b) >= today));
  const b = list[0];
  if (!b) return null;
  return (
    <Pressable onPress={onOpen} accessibilityLabel="Biletlerim" style={({ hovered }: any) => [s.mini, lift, webHover, hovered && { transform: [{ translateY: -1 }] }]}>
      <View style={s.miniIcon}><IconTicket size={20} color="#fff" /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.kicker}>BİLETLERİM · {list.length} ETKİNLİK</Text>
        <Text style={s.miniAd} numberOfLines={1}>{b.ad}</Text>
        <Text style={s.alt} numberOfLines={1}>{kalan(b, today)} · {saat(b)}{b.qr ? ' · QR hazır' : ''}</Text>
      </View>
      <IconArrow size={16} color={colors.accent2} />
    </Pressable>
  );
}

export function BiletlerScreen({ wide = false }: { wide?: boolean }) {
  const today = dateKey(new Date());
  const hepsi = sirala(useBiletler());
  const gelecek = hepsi.filter((b) => sonGun(b) >= today);
  const gecmis = hepsi.filter((b) => sonGun(b) < today).reverse();
  const [qr, setQr] = useState<Bilet | null>(null);
  const [eski, setEski] = useState(false);
  const { width, height } = useWindowDimensions();
  const boy = Math.min(width - 72, height - 260, 420);
  useBackClose(!!qr, () => setQr(null));

  const kart = (b: Bilet) => {
    const d = tarihOf(b.tarih);
    const k = kalan(b, today);
    return (
      <View key={b.id} style={[s.card, lift, wide && s.cardWide]}>
        <View style={s.top}>
          <View style={s.dateBox}>
            <Text style={s.dateNum}>{d.getDate()}</Text>
            <Text style={s.dateAy}>{AY[d.getMonth()]}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={s.ad}>{b.ad}</Text>
            <Text style={s.alt}>{GUN[d.getDay()]}{b.bitis ? ` – ${GUN[tarihOf(b.bitis).getDay()]}` : ''} · {saat(b)}</Text>
          </View>
          <Text style={[s.kalan, (k === 'bugün' || k === 'yarın') && s.kalanYakin]}>{k}</Text>
        </View>
        {!!b.m && (
          <Pressable onPress={() => setQr(b)} accessibilityLabel={`${b.ad} QR kodunu aç`} style={({ hovered }: any) => [s.qrBtn, webHover, hovered && { opacity: 0.9 }]}>
            <View style={s.qrMini}><Qr m={b.m} size={58} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.qrBas}>Giriş QR kodu</Text>
              <Text style={s.qrAlt}>Büyütmek için dokun</Text>
            </View>
          </Pressable>
        )}
        <Satir ad="Durum" deger={b.durum} />
        <Satir ad="Yer" deger={b.yer} />
        <Satir ad="Kod" deger={b.kod} />
        <Satir ad="Getir" deger={b.getir?.join(', ')} />
        <Satir ad="Akış" deger={b.akis?.join('\n')} />
        <Satir ad="Not" deger={b.not} />
        {(b.harita || b.link) && (
          <View style={s.btnRow}>
            {!!b.harita && <Pressable onPress={() => Linking.openURL(b.harita!)} style={s.btn}><Text style={s.btnText}>Yol tarifi</Text></Pressable>}
            {!!b.link && <Pressable onPress={() => Linking.openURL(b.link!)} style={s.btn}><Text style={s.btnText}>Etkinlik sayfası</Text></Pressable>}
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      <View>
        <Text style={[s.h, onBg]}>Biletlerim</Text>
        <Text style={[s.hSub, onBgSoft]}>{gelecek.length ? `${gelecek.length} etkinlik · QR'ın ekran görüntüsünü de al` : 'Yaklaşan etkinlik yok'}</Text>
      </View>
      <View style={wide ? s.grid : { gap: 14 }}>{gelecek.map(kart)}</View>
      {gecmis.length > 0 && (
        <Pressable onPress={() => setEski(!eski)} style={s.eskiBtn}><Text style={s.btnText}>{eski ? 'Geçmişi gizle' : `Geçmiş etkinlikler (${gecmis.length})`}</Text></Pressable>
      )}
      {eski && <View style={[wide ? s.grid : { gap: 14 }, { opacity: 0.75 }]}>{gecmis.map(kart)}</View>}

      <Modal visible={!!qr} transparent animationType="fade" onRequestClose={() => setQr(null)}>
        <Pressable style={s.ort} onPress={() => setQr(null)}>
          {!!qr?.m && (
            <View style={s.qrKart}>
              <Text style={s.qrAd}>{qr.ad}</Text>
              <Qr m={qr.m} size={boy} />
              {!!qr.kod && <Text style={s.qrKod} selectable>{qr.kod}</Text>}
              <Text style={s.qrIpucu}>Okunmazsa ekran parlaklığını aç. Kapatmak için dokun.</Text>
            </View>
          )}
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

function Satir({ ad, deger }: { ad: string; deger?: string }) {
  if (!deger) return null;
  return (
    <View style={s.satir}>
      <Text style={s.satirAd}>{ad}</Text>
      <Text style={s.satirD} selectable>{deger}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' },
  h: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  hSub: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 10 },
  cardWide: { flexBasis: 380, flexGrow: 1, maxWidth: 620 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateBox: { width: 52, height: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: VURGU },
  dateNum: { fontSize: 20, fontWeight: '900', color: '#fff', lineHeight: 23 },
  dateAy: { fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.9)' },
  ad: { fontSize: 16, fontWeight: '800', color: colors.text },
  alt: { fontSize: 13, fontWeight: '600', color: colors.textSoft },
  kalan: { fontSize: 12, fontWeight: '800', color: colors.accent2, backgroundColor: accentA(0.12), borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden' },
  kalanYakin: { color: '#fff', backgroundColor: '#C94F56' },
  qrBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.cta, borderRadius: 16, padding: 8 },
  qrMini: { borderRadius: 10, overflow: 'hidden' },
  qrBas: { fontSize: 15, fontWeight: '800', color: '#fff' },
  qrAlt: { fontSize: 12.5, fontWeight: '600', color: 'rgba(255,255,255,0.75)', marginTop: 1 },
  satir: { flexDirection: 'row', gap: 10 },
  satirAd: { width: 52, fontSize: 12.5, fontWeight: '800', color: colors.accent2, lineHeight: 19 },
  satirD: { flex: 1, fontSize: 13.5, fontWeight: '600', color: colors.text, lineHeight: 19 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  btn: { backgroundColor: 'rgba(255,255,255,0.65)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  btnText: { fontSize: 13, fontWeight: '800', color: colors.text },
  eskiBtn: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14 },
  ort: { flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  qrKart: { backgroundColor: '#fff', borderRadius: 26, padding: 18, alignItems: 'center', gap: 8, maxWidth: 470 },
  qrAd: { fontSize: 18, fontWeight: '800', color: '#14231D', textAlign: 'center' },
  qrKod: { fontSize: 15, fontWeight: '800', color: '#14231D', textAlign: 'center' },
  qrIpucu: { fontSize: 12.5, fontWeight: '600', color: '#5B6B64', textAlign: 'center' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 20, padding: 12 },
  miniIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: VURGU, alignItems: 'center', justifyContent: 'center' },
  miniAd: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 1 },
  kicker: { fontSize: 10.5, fontWeight: '800', color: colors.textSoft, letterSpacing: 0.8 },
});
