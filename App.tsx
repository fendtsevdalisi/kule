import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, dark, darkGlass, glassPanel, lift, webHover, WIDE_MIN } from './src/theme';
import { Task, addTask, archiveTask, clearPastOnceReminders, dateKey, loadState, updateTask, useStore } from './src/store';
import { pushReminders } from './src/reminders';
import { useBackClose } from './src/back';
import { HomeScreen } from './src/Home';
import { ChartsScreen } from './src/Charts';
import { TasksScreen } from './src/Tasks';
import { TaskModal } from './src/Modals';
import { startAutoSync, syncNow, useSyncStatus } from './src/sync';
import { Backdrop } from './src/Backdrop';
import { OverviewScreen } from './src/Overview';
import { MCATS, MessagesScreen, useGrouped } from './src/Mesaj';
import { Progress } from './src/Anim';
import { SettingsScreen } from './src/Ayarlar';
import { ProgramScreen } from './src/Program';
import { BiletlerScreen } from './src/Biletler';
import { FinansScreen } from './src/Finans';
import { IconBook, IconChart, IconGear, IconHome, IconList, IconMail, IconPlus, IconSearch, IconSun, IconSync, IconTicket, IconWallet } from './src/Icons';

type Tab = 'tickets' | 'finans' | 'overview' | 'day' | 'program' | 'messages' | 'charts' | 'tasks' | 'settings';
type Item = { id: Tab; label: string; Icon: typeof IconHome };
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: 'GÜNÜM', items: [{ id: 'overview', label: 'Genel bakış', Icon: IconHome }, { id: 'day', label: 'Günlük plan ve kule', Icon: IconSun }, { id: 'program', label: 'Ders ve sınavlar', Icon: IconBook }, { id: 'tickets', label: 'Biletlerim', Icon: IconTicket }] },
  { title: 'PARA', items: [{ id: 'finans', label: 'Finans', Icon: IconWallet }] },
  { title: 'GELEN KUTUSU', items: [{ id: 'messages', label: 'Mesajlar', Icon: IconMail }] },
  { title: 'ANALİZ', items: [{ id: 'charts', label: 'Grafikler', Icon: IconChart }, { id: 'tasks', label: 'Görevler', Icon: IconList }] },
  { title: 'UYGULAMA', items: [{ id: 'settings', label: 'Ayarlar', Icon: IconGear }] },
];
const PHONE_TABS: Item[] = [
  { id: 'overview', label: 'Özet', Icon: IconHome },
  { id: 'day', label: 'Günüm', Icon: IconSun },
  { id: 'program', label: 'Program', Icon: IconBook },
  { id: 'messages', label: 'Mesajlar', Icon: IconMail },
  { id: 'charts', label: 'Grafikler', Icon: IconChart },
  { id: 'tasks', label: 'Görevler', Icon: IconList },
];

export default function App() {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_MIN;
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [mcat, setMcat] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    loadState().then(() => setReady(true));
  }, []);

  // Veri yüklendikten sonra bulut eşitlemesi başlar
  useEffect(() => (ready ? startAutoSync() : undefined), [ready]);

  // Görev/hatırlatıcı değişince Android uygulamasına bildir (bildirimleri o zamanlar)
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  useEffect(() => {
    if (!ready) return;
    clearPastOnceReminders(); // günü geçmiş tek seferlik hatırlatıcıyı kapat
    pushReminders(tasks, logs);
  }, [ready, tasks, logs]);

  // Android geri tuşu: Özet dışındaki sekmedeyken uygulamadan çıkmak yerine Özet'e döner
  useBackClose(tab !== 'overview', () => setTab('overview'));

  const openForm = (t: Task | null) => {
    setEditing(t);
    setFormOpen(true);
  };
  const openMessages = (c: string) => {
    setMcat(c);
    setTab('messages');
  };

  const pages = ready && (
    <View key={tab} style={[{ flex: 1 }, fadeIn]}>
      {tab === 'overview' && <OverviewScreen wide={wide} onOpenDay={() => setTab('day')} onOpenTickets={() => setTab('tickets')} onOpenFinans={() => setTab('finans')} onOpenMessages={openMessages} onOpenSettings={() => setTab('settings')} />}
      {tab === 'settings' && <SettingsScreen wide={wide} />}
      {tab === 'program' && <ProgramScreen wide={wide} />}
      {tab === 'tickets' && <BiletlerScreen wide={wide} />}
      {tab === 'finans' && <FinansScreen wide={wide} />}
      {tab === 'day' && <HomeScreen wide={wide} onAdd={() => openForm(null)} />}
      {tab === 'messages' && <MessagesScreen wide={wide} cat={mcat} setCat={setMcat} query={query} />}
      {tab === 'charts' && <ChartsScreen wide={wide} />}
      {tab === 'tasks' && <TasksScreen wide={wide} onEdit={openForm} onAdd={() => openForm(null)} />}
    </View>
  );

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: colors.base }}>
        <Backdrop pale={!wide} />
        <SafeAreaView style={s.root}>
          <StatusBar style={wide ? 'light' : 'dark'} />
          {wide ? (
            <View style={s.wideRoot}>
              <Sidebar tab={tab} setTab={setTab} mcat={mcat} openMessages={openMessages} onAdd={() => openForm(null)} />
              <View style={{ flex: 1, minWidth: 0, gap: 14 }}>
                <TopBar query={query} setQuery={(q) => { setQuery(q); if (q && tab !== 'messages') openMessages('all'); }} onAdd={() => openForm(null)} />
                <View style={[glassPanel, s.main]}>{pages}</View>
              </View>
            </View>
          ) : (
            <>
              <View style={{ flex: 1 }}>{pages}</View>
              <PhoneBar tab={tab} setTab={setTab} />
            </>
          )}
          <TaskModal
            visible={formOpen}
            task={editing}
            onClose={() => setFormOpen(false)}
            onSave={(name, kind, color, cat, remind, remindDays, remindOnce, remindDate) => {
              // 'tek' = tek seferlik iş: süresiz (tap) + tek bayrağı
              const tek = kind === 'tek';
              const k = kind === 'tek' ? 'tap' : kind;
              if (editing) updateTask(editing.id, { name: name.trim(), kind: k, color, cat, remind, remindDays, remindOnce, remindDate, tek });
              else addTask(name, k, color, cat, remind, remindDays, remindOnce, remindDate, tek);
              setFormOpen(false);
            }}
            onDelete={() => {
              if (editing) archiveTask(editing.id);
              setFormOpen(false);
            }}
          />
        </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

function Sidebar({ tab, setTab, mcat, openMessages, onAdd }: { tab: Tab; setTab: (t: Tab) => void; mcat: string; openMessages: (c: string) => void; onAdd: () => void }) {
  const { by, pending } = useGrouped();
  const tasks = useStore((st) => st.tasks);
  const logs = useStore((st) => st.logs);
  const today = dateKey(new Date());
  const day = logs[today] ?? {};
  const list = tasks.filter((t) => (!t.archived && t.createdAt <= today) || t.id in day);
  const done = list.filter((t) => t.id in day).length;

  return (
    <View style={[darkGlass, s.side]}>
      <View style={s.brand}>
        <Image source={require('./assets/kule-logo-128.png')} style={s.logo} accessibilityLabel="Kule" />
        <View>
          <Text style={s.brandName}>Kule</Text>
          <Text style={s.brandSub}>Her gün bir kat daha</Text>
        </View>
      </View>
      {SECTIONS.map((sec) => (
        <View key={sec.title} style={{ gap: 2 }}>
          <Text style={s.menuSec}>{sec.title}</Text>
          {sec.items.map(({ id, label, Icon }) => {
            const on = tab === id && (id !== 'messages' || mcat === 'all');
            return (
              <Pressable key={id} onPress={() => (id === 'messages' ? openMessages('all') : setTab(id))} style={({ hovered }: any) => [s.menuItem, webHover, on && s.menuOn, !on && hovered && s.menuHover]}>
                <Icon size={18} color={on ? dark.text : dark.soft} />
                <Text style={[s.menuText, on && { color: dark.text }]}>{label}</Text>
                {id === 'messages' && pending > 0 && <Text style={s.badge}>{pending}</Text>}
              </Pressable>
            );
          })}
          {sec.title === 'GELEN KUTUSU' &&
            MCATS.map((c) => {
              const on = tab === 'messages' && mcat === c.id;
              const n = by[c.id].filter((i) => !i.done).length;
              return (
                <Pressable key={c.id} onPress={() => openMessages(c.id)} style={({ hovered }: any) => [s.subItem, webHover, on && s.menuOn, !on && hovered && s.menuHover]}>
                  <View style={[s.subDot, { backgroundColor: c.color }]} />
                  <Text style={[s.subText, on && { color: dark.text }]} numberOfLines={1}>{c.label}</Text>
                  {n > 0 && <Text style={s.subN}>{n}</Text>}
                </Pressable>
              );
            })}
        </View>
      ))}
      <View style={{ flex: 1 }} />
      <View style={s.dayBox}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={s.dayBoxTitle}>Bugün</Text>
          <Text style={s.dayBoxVal}>{done}/{list.length} görev</Text>
        </View>
        <Progress value={list.length ? done / list.length : 0} color={dark.ok} height={6} />
      </View>
      <Pressable onPress={onAdd} style={({ hovered }: any) => [s.menuItem, webHover, hovered && s.menuHover]}>
        <IconPlus size={18} color={dark.soft} />
        <Text style={s.menuText}>Yeni görev</Text>
      </Pressable>
    </View>
  );
}

function TopBar({ query, setQuery, onAdd }: { query: string; setQuery: (q: string) => void; onAdd: () => void }) {
  const sync = useSyncStatus();
  const sDot = sync.state === 'ok' ? dark.ok : sync.state === 'error' ? '#FF8A80' : sync.state === 'syncing' ? '#F2B784' : dark.faint;
  const sTxt = sync.state === 'ok' ? 'Eşitlendi' : sync.state === 'error' ? 'Eşitleme hatası' : sync.state === 'syncing' ? 'Eşitleniyor' : 'Çevrimdışı';
  return (
    <View style={[darkGlass, s.top]}>
      <View style={s.search}>
        <IconSearch size={16} color={dark.soft} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Mesajlarda ara: burs, vize, toplantı…" placeholderTextColor={dark.faint} style={s.searchInput} />
        {!!query && (
          <Pressable onPress={() => setQuery('')}><Text style={{ color: dark.soft, fontWeight: '800' }}>✕</Text></Pressable>
        )}
      </View>
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => syncNow()} style={({ hovered }: any) => [s.syncPill, webHover, hovered && { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
        <View style={[s.syncDot, { backgroundColor: sDot }]} />
        <Text style={s.syncText}>{sTxt}</Text>
        <IconSync size={14} color={dark.soft} />
      </Pressable>
      <Pressable onPress={onAdd} style={({ hovered }: any) => [s.addBtn, webHover, hovered && { transform: [{ translateY: -1 }] }]}>
        <IconPlus size={16} color="#14231D" />
        <Text style={s.addText}>Yeni görev</Text>
      </Pressable>
    </View>
  );
}

function PhoneBar({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const { pending } = useGrouped();
  return (
    <View style={[s.bar, lift]}>
      {PHONE_TABS.map(({ id, label, Icon }) => {
        const on = tab === id;
        return (
          <Pressable key={id} onPress={() => setTab(id)} style={s.tab}>
            <View style={[s.tabPill, on && s.tabOn]}>
              <Icon size={20} color={on ? '#fff' : colors.textSoft} />
              {id === 'messages' && pending > 0 && !on && <View style={s.tabDot} />}
            </View>
            <Text style={[s.tabText, on && { color: colors.text }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const fadeIn = Platform.OS === 'web' ? ({ animationName: 'kuleFade', animationDuration: '320ms', animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)' } as object) : {};
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('kule-anim')) {
  const st = document.createElement('style');
  st.id = 'kule-anim';
  st.textContent = '@keyframes kuleFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}';
  document.head.appendChild(st);
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  wideRoot: { flex: 1, flexDirection: 'row', gap: 14, padding: 14 },
  main: { flex: 1, overflow: 'hidden' },
  side: { width: 248, padding: 14, gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 6, paddingTop: 4, marginBottom: 2 },
  logo: { width: 40, height: 40, borderRadius: 11 },
  brandName: { fontSize: 17, fontWeight: '800', color: dark.text },
  brandSub: { fontSize: 11, fontWeight: '500', color: dark.soft },
  menuSec: { fontSize: 10.5, fontWeight: '800', color: dark.faint, letterSpacing: 1.2, paddingHorizontal: 10, marginBottom: 2 },
  menuItem: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 13, borderWidth: 1, borderColor: 'transparent' },
  menuOn: { backgroundColor: dark.pill, borderColor: dark.pillLine },
  menuHover: { backgroundColor: dark.hover },
  menuText: { flex: 1, fontSize: 14, fontWeight: '600', color: dark.soft },
  badge: { fontSize: 11, fontWeight: '800', color: colors.cta, backgroundColor: dark.badge, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 1, overflow: 'hidden' },
  subItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingLeft: 36, paddingRight: 10, borderRadius: 11, borderWidth: 1, borderColor: 'transparent' },
  subDot: { width: 7, height: 7, borderRadius: 4 },
  subText: { flex: 1, fontSize: 13, fontWeight: '600', color: dark.soft },
  subN: { fontSize: 11, fontWeight: '700', color: dark.soft },
  dayBox: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 14, padding: 12, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  dayBoxTitle: { fontSize: 12, fontWeight: '800', color: dark.text },
  dayBoxVal: { fontSize: 11, fontWeight: '600', color: dark.soft },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, width: 380, maxWidth: '50%', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 13, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  searchInput: { flex: 1, color: dark.text, fontSize: 13.5, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  syncPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.06)' },
  syncDot: { width: 7, height: 7, borderRadius: 4 },
  syncText: { fontSize: 12.5, fontWeight: '600', color: dark.soft },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: dark.text, borderRadius: 13, paddingVertical: 9, paddingHorizontal: 14 },
  addText: { fontSize: 13, fontWeight: '800', color: colors.cta },
  bar: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 6, margin: 10, marginTop: 0, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.91)' },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabPill: { width: 48, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.accent },
  tabDot: { position: 'absolute', top: 4, right: 10, width: 7, height: 7, borderRadius: 4, backgroundColor: '#EB6834' },
  tabText: { fontSize: 11, fontWeight: '700', color: colors.textSoft },
});
