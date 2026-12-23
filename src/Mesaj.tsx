import { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { accentA, colors, lift, onBg, onBgSoft, webHover } from './theme';
import { Important, toggleImportant, useDersOzet, useImportant } from './sync';
import { addDays, dateKey, parseKey } from './store';
import { IconArrow, IconBook, IconBuilding, IconChat, IconCheck, IconForm, IconMail, IconTicket } from './Icons';
import { FadeIn } from './Anim';

// Gmail/WhatsApp'tan gelen önemli mesajlar konusuna göre kutulara ayrılır.
// Sıra önemlidir: önce ders, sonra başvuru, etkinlik, yurt; hiçbiri değilse "Kişisel & diğer".
export type MCat = { id: string; label: string; color: string; Icon: typeof IconMail; words: string[] };
export const MCATS: MCat[] = [
  { id: 'ders', label: 'Dersler', color: '#2A78D6', Icon: IconBook, words: ['ders', 'vize', 'sınav', 'final', 'ödev', 'deney', 'rapor', 'laboratuvar', 'fizik', 'matematik', 'algoritma', 'hoca', 'quiz', 'debsis', 'oryantasyon', 'rapor teslim', 'ödev teslim'] },
  { id: 'basvuru', label: 'Başvurular', color: '#EB6834', Icon: IconForm, words: ['başvuru', 'burs', 'staj', 'kura', 'evrak', 'kabul edildi', 'son tarih', 'kayıt', 'mülakat', 'kura sonuç'] },
  { id: 'etkinlik', label: 'Etkinlikler', color: '#6250D6', Icon: IconTicket, words: ['etkinlik', 'toplantı', 'gece', 'söyleşi', 'konferans', 'atölye', 'seminer', 'sunum', 'davet', 'tanıtım', 'katılım', 'kan bağışı', 'buluşma', 'gala', 'program', 'festival', 'yarışma', 'kongre', 'zirve'] },
  { id: 'yurt', label: 'Yurt & KYK', color: '#1BAF7A', Icon: IconBuilding, words: ['kyk', 'yurt', 'imza', 'yoklama'] },
  { id: 'diger', label: 'Kişisel & diğer', color: '#7D8B84', Icon: IconChat, words: [] },
];
const low = (s: string) => s.toLocaleLowerCase('tr');
const LETTER = /[a-zçğıöşüâîû0-9]/;
const wordStart = (text: string, w: string) => {
  for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + 1)) if (i === 0 || !LETTER.test(text[i - 1])) return true;
  return false;
};
export function catOf(i: Important): MCat {
  for (const text of [low(i.title), low(i.detail ?? '')]) {
    const hit = MCATS.find((c) => c.words.some((w) => wordStart(text, w)));
    if (hit) return hit;
  }
  return MCATS[MCATS.length - 1];
}

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const whenLabel = (k: string) => {
  const today = dateKey(new Date());
  if (k === today) return 'Bugün';
  if (k === addDays(today, -1)) return 'Dün';
  if (k === addDays(today, 1)) return 'Yarın';
  if (!k) return '';
  const d = parseKey(k);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

// Kategori başına bekleyen (yapılmadı) mesajlar; en yeni önce
export function useGrouped() {
  const all = useImportant();
  return useMemo(() => {
    const by: Record<string, Important[]> = {};
    for (const c of MCATS) by[c.id] = [];
    for (const i of all) by[catOf(i).id].push(i);
    for (const k of Object.keys(by)) by[k].sort((a, b) => Number(!!a.done) - Number(!!b.done) || b.date.localeCompare(a.date));
    const pending = all.filter((i) => !i.done).length;
    return { by, pending, all };
  }, [all]);
}

const fmtTime = (t: number) => {
  const d = new Date(t);
  return `${whenLabel(dateKey(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// Sabah özeti: her kutuda kaç bekleyen var ve en yenisi ne
export function BriefCard({ onOpen }: { onOpen: (cat: string) => void }) {
  const { by, pending, all } = useGrouped();
  const ozet = useDersOzet();
  const last = ozet?.t ?? 0;
  return (
    <View style={[s.card, lift]}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Sabah özeti</Text>
          <Text style={s.sub}>{all.length ? `${pending} bekleyen mesaj${last ? ` · son tarama ${fmtTime(last)}` : ''}` : 'Henüz mesaj yok'}</Text>
        </View>
        <Pressable onPress={() => onOpen('all')} style={({ hovered }: any) => [s.allBtn, webHover, hovered && { backgroundColor: accentA(0.18) }]}>
          <Text style={s.allText}>Tümü</Text>
          <IconArrow size={12} color={colors.accent2} />
        </Pressable>
      </View>
      {MCATS.map((c, n) => {
        const list = by[c.id];
        const wait = list.filter((i) => !i.done);
        const top = wait[0] ?? list[0];
        return (
          <FadeIn key={c.id} delay={120 + n * 70}>
            <Pressable onPress={() => onOpen(c.id)} style={({ hovered }: any) => [s.row, webHover, hovered && s.rowHover]}>
              <View style={[s.tile, { backgroundColor: c.color + '1F' }]}>
                <c.Icon size={18} color={c.color} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.rowLabel}>{c.label}</Text>
                <Text style={s.rowTop} numberOfLines={1}>{top ? top.title : 'Mesaj yok'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[s.count, !wait.length && { color: colors.textSoft }]}>{wait.length}</Text>
                <Text style={s.countSub}>{top ? whenLabel(top.date) : ''}</Text>
              </View>
            </Pressable>
          </FadeIn>
        );
      })}
    </View>
  );
}

// Mesajlar sayfası: kutular arası geçiş, bekleyen/tümü, arama
export function MessagesScreen({ wide = false, cat, setCat, query = '' }: { wide?: boolean; cat: string; setCat: (c: string) => void; query?: string }) {
  const { by, all } = useGrouped();
  const [mode, setMode] = useState<'wait' | 'all'>('wait');
  const [acik, setAcik] = useState<string | null>(null);
  const q = low(query.trim());
  const base = cat === 'all' ? [...all].sort((a, b) => Number(!!a.done) - Number(!!b.done) || b.date.localeCompare(a.date)) : by[cat] ?? [];
  const list = base.filter((i) => (mode === 'all' || !i.done) && (!q || low(i.title + ' ' + (i.detail ?? '')).includes(q)));
  const chips = [{ id: 'all', label: 'Tümü', color: colors.ink, n: all.filter((i) => !i.done).length }, ...MCATS.map((c) => ({ id: c.id, label: c.label, color: c.color, n: by[c.id].filter((i) => !i.done).length }))];

  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      <View style={s.pageHead}>
        <View style={{ flex: 1 }}>
          <Text style={[s.h1, onBg]}>Mesajlar</Text>
          <Text style={[s.sub, onBgSoft]}>Gmail ve WhatsApp'tan süzülen önemli mesajlar, konularına göre ayrıldı.</Text>
        </View>
        <View style={s.seg}>
          {(['wait', 'all'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[s.segBtn, mode === m && s.segOn]}>
              <Text style={[s.segText, mode === m && { color: '#fff' }]}>{m === 'wait' ? 'Bekleyen' : 'Tümü'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {chips.map((c) => {
          const on = cat === c.id;
          return (
            <Pressable key={c.id} onPress={() => setCat(c.id)} style={({ hovered }: any) => [s.chip, webHover, on && { backgroundColor: c.color, borderColor: c.color }, !on && hovered && { transform: [{ translateY: -1 }] }]}>
              {!on && <View style={[s.chipDot, { backgroundColor: c.color }]} />}
              <Text style={[s.chipText, on && { color: '#fff' }]}>{c.label}</Text>
              <Text style={[s.chipN, on && { color: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(255,255,255,0.18)' }]}>{c.n}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {!!q && <Text style={[s.sub, onBgSoft]}>"{query}" için {list.length} sonuç</Text>}

      {list.length === 0 && (
        <View style={[s.card, lift, { alignItems: 'center', paddingVertical: 36 }]}>
          <Text style={s.title}>Hepsi tamam ✨</Text>
          <Text style={s.sub}>{mode === 'wait' ? 'Bu kutuda bekleyen mesaj yok.' : 'Bu kutuda mesaj yok.'}</Text>
        </View>
      )}
      <View style={wide && Platform.OS === 'web' ? gridStyle : { gap: 12 }}>
        {list.map((i, n) => {
          const c = catOf(i);
          return (
            <FadeIn key={i.id} delay={Math.min(n, 12) * 40}>
              <View style={[s.msgBox, lift, i.done && { opacity: 0.55 }]}>
              <Pressable onPress={() => setAcik(acik === i.id ? null : i.id)} style={({ hovered }: any) => [s.msg, webHover, hovered && s.msgHover]}>
                <View style={[s.tile, { backgroundColor: c.color + '1F' }]}>
                  <c.Icon size={18} color={c.color} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text style={[s.msgTitle, i.done && { textDecorationLine: 'line-through' }]}>{i.title}</Text>
                  {!!i.detail && <Text style={s.msgDetail} numberOfLines={acik === i.id ? undefined : 3}>{i.detail}</Text>}
                  <View style={s.meta}>
                    <Text style={[s.src, i.source === 'gmail' ? s.srcG : s.srcW]}>{i.source === 'gmail' ? 'Gmail' : i.source === 'whatsapp' ? 'WhatsApp' : 'Not'}</Text>
                    <Text style={s.when}>{whenLabel(i.date)}</Text>
                    {cat === 'all' && <Text style={[s.when, { color: c.color }]}>· {c.label}</Text>}
                    <Text style={[s.when, { color: c.color }]}>{acik === i.id ? '▲ kapat' : i.asil?.length ? '▼ aslını gör' : '▼'}</Text>
                  </View>
                </View>
                <Pressable onPress={() => toggleImportant(i.id)} hitSlop={10} style={[s.check, { borderColor: c.color }, i.done && { backgroundColor: c.color }]}>
                  {i.done && <IconCheck size={15} color="#fff" />}
                </Pressable>
              </Pressable>
              {acik === i.id && (
                <View style={s.asilWrap}>
                  {!i.asil?.length && <Text style={s.asilMeta}>Bu kart eski sistemden; asıl mesaj kaydedilmemiş. Yeni gelen kartlarda asıl mesaj burada görünür.</Text>}
                  {i.asil?.map((a, k) => (
                    <View key={k} style={s.asil}>
                      <Text style={s.asilMeta}>
                        {a.tip === 'gmail' ? 'E-posta' : 'WhatsApp'}{a.kim ? ` · ${a.kim}` : ''}{a.tarih ? ` · ${a.tarih}` : ''}
                      </Text>
                      {!!a.konu && <Text style={s.asilKonu}>{a.konu}</Text>}
                      {!!a.metin && <Text style={s.asilMetin} selectable>{a.metin}</Text>}
                      {!!a.ekler?.length && <Text style={s.asilEk}>📎 {a.ekler.join(' · ')}</Text>}
                      {!!a.link && (
                        <Pressable onPress={() => Linking.openURL(a.link!)} style={[s.asilBtn, { backgroundColor: c.color }]}>
                          <Text style={s.asilBtnText}>{a.tip === 'gmail' ? "Gmail'de aç" : 'Aç'}</Text>
                        </Pressable>
                      )}
                    </View>
                  ))}
                  <Pressable onPress={() => toggleImportant(i.id)} style={[s.asilBtn, { backgroundColor: 'rgba(255,255,255,0.7)', alignSelf: 'flex-start' }]}>
                    <Text style={[s.asilBtnText, { color: colors.text }]}>{i.done ? 'Yapılmadı olarak işaretle' : 'Tamamlandı'}</Text>
                  </Pressable>
                </View>
              )}
              </View>
            </FadeIn>
          );
        })}
      </View>
    </ScrollView>
  );
}

const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 } as object;

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1280, alignSelf: 'center' },
  pageHead: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  h1: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, fontWeight: '500', color: colors.textSoft, marginTop: 2 },
  allBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 },
  allText: { fontSize: 12, fontWeight: '800', color: colors.accent2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 14 },
  rowHover: { backgroundColor: 'rgba(255,255,255,0.55)', transform: [{ translateX: 2 }] },
  tile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 14, fontWeight: '800', color: colors.text },
  rowTop: { fontSize: 12, color: colors.textSoft, marginTop: 1 },
  count: { fontSize: 18, fontWeight: '800', color: colors.text },
  countSub: { fontSize: 11, color: colors.textSoft, fontWeight: '600' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 14, padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  segBtn: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 10 },
  segOn: { backgroundColor: colors.cta },
  segText: { fontSize: 13, fontWeight: '700', color: colors.textSoft },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 13, fontWeight: '700', color: colors.text },
  chipN: { fontSize: 11, fontWeight: '800', color: colors.textSoft, backgroundColor: colors.surface, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' },
  msgBox: { backgroundColor: colors.card, borderRadius: 20, overflow: 'hidden' },
  msg: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  asilWrap: { paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  asil: { backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 14, padding: 12, gap: 6 },
  asilMeta: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  asilKonu: { fontSize: 14, fontWeight: '800', color: colors.text },
  asilMetin: { fontSize: 13, lineHeight: 20, color: colors.text },
  asilEk: { fontSize: 12, fontWeight: '700', color: colors.text },
  asilBtn: { alignSelf: 'flex-start', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  asilBtnText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  msgHover: { transform: [{ translateY: -2 }], backgroundColor: 'rgba(255,255,255,0.7)' },
  msgTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  msgDetail: { fontSize: 13, lineHeight: 19, color: colors.textSoft },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  src: { fontSize: 11, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, overflow: 'hidden' },
  srcW: { color: '#1C7A55', backgroundColor: 'rgba(37,170,110,0.14)' },
  srcG: { color: '#B5413A', backgroundColor: 'rgba(214,72,60,0.12)' },
  when: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2.2, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
