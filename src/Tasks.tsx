import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, lift, onBg, onBgSoft, tint, webHover } from './theme';
import { Task, addDays, dateKey, dayMinutes, fmtMinutes, useStore } from './store';
import { linkAccount, syncNow, useSyncStatus } from './sync';
import { TaskTable } from './TaskList';
import { IconPlus } from './Icons';
import { WaSources, getWaSources, openPhoneSettings, setWaChat, setWaClear, setWaPersonal } from './reminders';

const fmtTime = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function TasksScreen({ onEdit, onAdd, wide = false }: { onEdit: (t: Task) => void; onAdd: () => void; wide?: boolean }) {
  const tasks = useStore((st) => st.tasks).filter((t) => !t.archived && !(t.tek && t.createdAt > dateKey(new Date())));  // ileri tarihli tek seferlik işler (örn. gelecek ayların yurt ödemesi) günü gelince görünür
  const logs = useStore((st) => st.logs);
  const today = dateKey(new Date());
  const timed = tasks.filter((t) => t.kind === 'timed').length;
  const reminders = tasks.filter((t) => t.remind).length;
  const weekMin = Array.from({ length: 7 }, (_, i) => dayMinutes(logs, addDays(today, -i))).reduce((a, b) => a + b, 0);

  const head = (
    <View style={s.pageHead}>
      <View style={{ flex: 1, minWidth: 220 }}>
        <Text style={[s.h, onBg]}>Görevler</Text>
        <Text style={[s.sub, onBgSoft]}>{tasks.length} görev · {timed} süreli · {reminders} hatırlatıcı · son 7 günde {fmtMinutes(weekMin)}</Text>
      </View>
      <Pressable onPress={onAdd} style={({ hovered }: any) => [s.cta, webHover, hovered && { transform: [{ translateY: -1 }] }]}>
        <IconPlus size={15} color="#fff" />
        <Text style={s.ctaText}>Yeni görev</Text>
      </Pressable>
    </View>
  );
  const table = <TaskTable tasks={tasks} logs={logs} today={today} wide={wide} onEdit={onEdit} onAdd={onAdd} />;
  return (
    <ScrollView contentContainerStyle={wide ? s.pageWide : s.page}>
      {head}
      {table}
    </ScrollView>
  );
}

// WhatsApp özeti kaynakları (yalnız Android uygulamasında görünür)
export function WhatsAppCard() {
  const [src, setSrc] = useState<WaSources | null>(() => getWaSources());
  useEffect(() => {
    const id = setInterval(() => setSrc(getWaSources()), 4000); // yeni görülen gruplar listeye düşsün
    return () => clearInterval(id);
  }, []);
  if (!src) return null;
  const toggle = (name: string, on: boolean) => { setWaChat(name, on); setSrc(getWaSources()); };
  return (
    <View style={[s.cloud, lift]}>
      <Text style={s.cloudTitle}>WhatsApp özeti kaynakları</Text>
      <Text style={s.meta}>Özet, WhatsApp bildirimlerinden toplanır. WhatsApp'ta sessize alınmış gruplardan bildirim gelmediği için mesajları okunamaz. Gürültü istemiyorsan grubu sessize alma, aşağıdaki "Bildirimleri gizle" seçeneğini aç.</Text>
      <Pressable onPress={() => { setWaClear(!src.clear); setSrc(getWaSources()); }} style={s.waRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.waName}>Bildirimleri gizle</Text>
          <Text style={s.meta}>Özete alınan grupların bildirimi okununca kaybolur, ses ve titreşim yapmaz</Text>
        </View>
        <View style={[s.sw, src.clear && s.swOn]}><View style={[s.knob, src.clear && s.knobOn]} /></View>
      </Pressable>
      <Pressable onPress={() => { setWaPersonal(!src.personal); setSrc(getWaSources()); }} style={s.waRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.waName}>Kişisel sohbetler</Text>
          <Text style={s.meta}>Gruplar dışındaki kişilerden gelen mesajlar</Text>
        </View>
        <View style={[s.sw, src.personal && s.swOn]}><View style={[s.knob, src.personal && s.knobOn]} /></View>
      </Pressable>
      <Pressable onPress={() => openPhoneSettings()} style={s.ghost}><Text style={s.ghostText}>İzinler ve ekran okuyucu ayarları</Text></Pressable>
      <Text style={s.label}>Gruplar</Text>
      {src.chats.length === 0 && <Text style={s.meta}>Henüz grup görülmedi. Bir gruptan mesaj gelince burada listelenir.</Text>}
      {src.chats.map((c) => (
        <Pressable key={c.name} onPress={() => toggle(c.name, !c.on)} style={s.waRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.waName} numberOfLines={1}>{c.name}</Text>
            <Text style={s.meta}>{c.n} mesaj görüldü</Text>
          </View>
          <View style={[s.sw, c.on && s.swOn]}><View style={[s.knob, c.on && s.knobOn]} /></View>
        </Pressable>
      ))}
    </View>
  );
}

// Bulut yedek: hesap kodu + başka cihazdan bağlanma
export function CloudCard() {
  const userId = useStore((st) => st.userId);
  const status = useSyncStatus();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const label =
    status.state === 'syncing' ? 'Eşitleniyor…'
    : status.state === 'ok' ? `Yedeklendi · ${fmtTime(status.at)}`
    : status.state === 'error' ? 'Bağlantı yok, internet gelince tekrar denenecek'
    : status.state === 'off' ? 'Bulut kapalı'
    : 'Hazır';

  const link = async () => {
    setBusy(true);
    setMsg('');
    const r = await linkAccount(code);
    setBusy(false);
    if (r === 'ok') { setMsg('Bağlandı. Kayıtlar birleştirildi.'); setCode(''); }
    else if (r === 'notfound') setMsg('Bu kodla kayıt bulunamadı.');
    else setMsg('Bağlanılamadı, internetini kontrol et.');
  };

  return (
    <View style={[s.cloud, lift]}>
      <Text style={s.cloudTitle}>Bulut yedek</Text>
      <Text style={s.meta}>Kayıtların telefonda durur ve otomatik buluta yedeklenir. Telefon değişse de kaybolmaz.</Text>
      <Text style={s.label}>Hesap kodun</Text>
      <Text selectable style={s.code}>{userId}</Text>
      <Text style={[s.meta, status.state === 'error' && { color: colors.danger }]}>{label}</Text>
      <Pressable onPress={() => syncNow()} style={s.ghost}><Text style={s.ghostText}>Şimdi eşitle</Text></Pressable>

      <Text style={[s.label, { marginTop: 8 }]}>Başka cihazdaki hesabı bağla</Text>
      <TextInput
        value={code}
        onChangeText={setCode}
        placeholder="tk-xxxxxxxxxxxx"
        placeholderTextColor={colors.textSoft}
        autoCapitalize="none"
        autoCorrect={false}
        style={s.input}
      />
      <Pressable onPress={link} disabled={busy || !code.trim()} style={[s.ghost, (busy || !code.trim()) && { opacity: 0.5 }]}>
        <Text style={s.ghostText}>{busy ? 'Bağlanıyor…' : 'Bağla'}</Text>
      </Pressable>
      {!!msg && <Text style={s.meta}>{msg}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110 },
  pageWide: { padding: 28, gap: 18, paddingBottom: 60, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  pageHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' },
  h: { fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  sub: { fontSize: 13, fontWeight: '500', color: colors.textSoft, marginTop: 2 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cta, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 16 },
  ctaText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  meta: { fontSize: 12.5, color: colors.textSoft, marginTop: 2, lineHeight: 18 },
  cloud: { backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 6 },
  cloudTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  label: { fontSize: 11, fontWeight: '800', color: colors.textSoft, marginTop: 8, letterSpacing: 0.8, textTransform: 'uppercase' },
  code: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: 0.6, backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, overflow: 'hidden', alignSelf: 'flex-start' },
  input: { backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, fontSize: 14, color: colors.text, borderWidth: 1, borderColor: tint(0.12) },
  ghost: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderRadius: 11, paddingVertical: 8, paddingHorizontal: 13, marginTop: 4 },
  waRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  waName: { fontSize: 14, fontWeight: '700', color: colors.text },
  sw: { width: 44, height: 26, borderRadius: 13, backgroundColor: tint(0.16), padding: 3, justifyContent: 'center' },
  swOn: { backgroundColor: colors.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  knobOn: { alignSelf: 'flex-end' },
  ghostText: { fontSize: 13, fontWeight: '800', color: colors.accent2 },
});
