import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BG_IMAGE, BG_KEY, DEFAULT_BLUR, GUNLUK, TEMA, TemaId, TemaKayit, accentA, colors, lift, onBg, onBgSoft, tint, webHover } from './theme';
import { saveTemaRemote } from './sync';
import { CloudCard, WhatsAppCard } from './Tasks';
import { IconCheck } from './Icons';

const THEMES: { id: TemaId; label: string; sub: string; g: [string, string, string]; acc: string }[] = [
  { id: 'orman', label: 'Orman', sub: 'Sisli dağlar, yeşil cam', g: ['#173F37', '#5C8A77', '#1A3B30'], acc: '#2F7A5A' },
  { id: 'aksam', label: 'Akşam', sub: 'Sıcak ev ışığı, bakır vurgu', g: ['#3A2A20', '#B07A55', '#2A1C14'], acc: '#C26A3D' },
];
const BLURS = [
  { v: 0, label: 'Net' },
  { v: 4, label: 'Az' },
  { v: 10, label: 'Orta' },
  { v: 18, label: 'Çok' },
];

const reload = () => {
  if (Platform.OS === 'web' && typeof location !== 'undefined') location.reload();
};
// Temayı bu cihaza yazar, buluta gönderir (öbür cihaz da geçsin) ve sayfayı yeniler
async function applyTema(patch: Partial<TemaKayit>) {
  const next: TemaKayit = { ...TEMA, ...patch, u: Date.now() };
  try {
    localStorage.setItem('kule.tema', JSON.stringify(next));
  } catch {}
  await saveTemaRemote(next).catch(() => {});
  reload();
}

// Seçilen resmi en fazla 1920 px'e küçültüp JPEG olarak bu cihaza kaydeder
function pickImage(onErr: (m: string) => void) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return onErr('Resim yükleme yalnız tarayıcıda çalışır.');
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1920 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.84;
      let data = c.toDataURL('image/jpeg', q);
      while (data.length > 1_800_000 && q > 0.4) data = c.toDataURL('image/jpeg', (q -= 0.12));
      try {
        localStorage.setItem(BG_KEY, data);
        reload();
      } catch {
        onErr('Resim çok büyük, kaydedilemedi. Daha küçük bir resim dene.');
      }
    };
    img.onerror = () => onErr('Bu dosya açılamadı.');
    img.src = url;
  };
  inp.click();
}

export function GorunumCard() {
  const [err, setErr] = useState('');
  const local = (() => {
    try {
      return !!localStorage.getItem(BG_KEY);
    } catch {
      return false;
    }
  })();
  const blurNow = TEMA.blur ?? DEFAULT_BLUR;
  return (
    <View style={[s.card, lift]}>
      <Text style={s.title}>Görünüm</Text>
      <Text style={s.sub}>Tema ve arka plan. Arayüz her zaman şeffaf cam kalır.</Text>

      <Text style={s.label}>Tema</Text>
      <View style={s.themes}>
        {THEMES.map((t) => {
          const on = TEMA.id === t.id;
          return (
            <Pressable key={t.id} onPress={() => !on && applyTema({ id: t.id })} style={({ hovered }: any) => [s.theme, webHover, on && { borderColor: t.acc, borderWidth: 2 }, hovered && !on && { transform: [{ translateY: -2 }] }]}>
              <LinearGradient colors={t.g} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.preview}>
                <View style={s.pvSide} />
                <View style={{ flex: 1, gap: 5 }}>
                  <View style={s.pvBar} />
                  <View style={{ flexDirection: 'row', gap: 5 }}>
                    <View style={[s.pvCard, { backgroundColor: t.acc }]} />
                    <View style={s.pvCard} />
                    <View style={s.pvCard} />
                  </View>
                  <View style={[s.pvCard, { flex: 1 }]} />
                </View>
              </LinearGradient>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.tName}>{t.label}</Text>
                  <Text style={s.tSub}>{t.sub}</Text>
                </View>
                {on && <View style={[s.tick, { backgroundColor: t.acc }]}><IconCheck size={12} color="#fff" /></View>}
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.label}>Arka plan resmi</Text>
      <Text style={s.sub}>
        {local ? 'Bu cihaza yüklediğin resim kullanılıyor.' : TEMA.bg === GUNLUK ? 'Her gün farklı bir doğa fotoğrafı (30 fotoğraf sırayla döner).' : BG_IMAGE ? 'Seçilmiş bir resim kullanılıyor.' : 'Temanın kendi çizimi kullanılıyor.'}
      </Text>
      <View style={s.btnRow}>
        {(local || TEMA.bg !== GUNLUK) && (
          <Pressable
            onPress={() => {
              try { localStorage.removeItem(BG_KEY); } catch {}
              applyTema({ bg: GUNLUK });
            }}
            style={({ hovered }: any) => [s.cta, webHover, hovered && { transform: [{ translateY: -1 }] }]}
          >
            <Text style={s.ctaText}>Her gün farklı doğa resmi</Text>
          </Pressable>
        )}
        <Pressable onPress={() => pickImage(setErr)} style={({ hovered }: any) => [s.cta, webHover, hovered && { transform: [{ translateY: -1 }] }]}>
          <Text style={s.ctaText}>Resim yükle</Text>
        </Pressable>
        {(local || TEMA.bg) && (
          <Pressable
            onPress={() => {
              try { localStorage.removeItem(BG_KEY); } catch {}
              if (TEMA.bg) applyTema({ bg: null });
              else reload();
            }}
            style={s.ghost}
          >
            <Text style={s.ghostText}>Temanın çizimine dön</Text>
          </Pressable>
        )}
      </View>
      {!!err && <Text style={[s.sub, { color: colors.danger }]}>{err}</Text>}

      <Text style={s.label}>Arka plan bulanıklığı</Text>
      <View style={s.seg}>
        {BLURS.map((b) => (
          <Pressable key={b.v} onPress={() => b.v !== blurNow && applyTema({ blur: b.v })} style={[s.segBtn, blurNow === b.v && s.segOn]}>
            <Text style={[s.segText, blurNow === b.v && { color: '#fff' }]}>{b.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.note}>Yüklediğin resim yalnız bu cihazda durur. Bana "şu resmi kullan" dersen ben siteye koyarım, iki cihazda da görünür.</Text>
    </View>
  );
}

export function SettingsScreen({ wide = false }: { wide?: boolean }) {
  const web = Platform.OS === 'web';
  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      <View>
        <Text style={[s.h, onBg]}>Ayarlar</Text>
        <Text style={[s.sub, onBgSoft]}>Görünüm, bulut yedek ve WhatsApp özeti</Text>
      </View>
      {wide && web ? (
        <View style={grid}>
          <GorunumCard />
          <View style={{ gap: 16 }}>
            <CloudCard />
            <WhatsAppCard />
          </View>
        </View>
      ) : (
        <>
          <GorunumCard />
          <CloudCard />
          <WhatsAppCard />
        </>
      )}
    </ScrollView>
  );
}

const grid = { display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' } as object;

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  h: { fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 6 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, fontWeight: '500', color: colors.textSoft, marginTop: 2 },
  label: { fontSize: 11, fontWeight: '800', color: colors.textSoft, marginTop: 14, letterSpacing: 0.8, textTransform: 'uppercase' },
  themes: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 4 },
  theme: { flexGrow: 1, flexBasis: 200, gap: 10, padding: 10, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 2, borderColor: 'transparent' },
  preview: { height: 110, borderRadius: 12, padding: 8, flexDirection: 'row', gap: 6, overflow: 'hidden' },
  pvSide: { width: 22, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.28)' },
  pvBar: { height: 10, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.25)' },
  pvCard: { flex: 1, height: 26, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.45)' },
  tName: { fontSize: 14, fontWeight: '800', color: colors.text },
  tSub: { fontSize: 12, color: colors.textSoft },
  tick: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 6 },
  cta: { backgroundColor: colors.cta, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
  ctaText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  ghost: { backgroundColor: accentA(0.12), borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  ghostText: { fontSize: 13, fontWeight: '800', color: colors.accent2 },
  seg: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 12, padding: 3, borderWidth: 1, borderColor: tint(0.08), marginTop: 4 },
  segBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 9 },
  segOn: { backgroundColor: colors.cta },
  segText: { fontSize: 12.5, fontWeight: '700', color: colors.textSoft },
  note: { fontSize: 12, color: colors.textSoft, marginTop: 12, lineHeight: 17 },
});
