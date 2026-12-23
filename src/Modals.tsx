import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { accentA, colors, GRADIENT, lift, TASK_COLORS } from './theme';
import { CATEGORIES, Task, TaskKind, addDays, dateKey, fmtMinutes, getState, parseKey } from './store';
import { useBackClose } from './back';

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  useBackClose(visible, onClose); // Android geri tuşu uygulamadan çıkmak yerine pencereyi kapatır
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={[s.sheet, lift]} onPress={() => {}}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Ana ekrandaki gezinme çubuğuyla aynı dil: seçili olan degrade, diğerleri cam
export function Pill({ on, onPress, children, style }: { on: boolean; onPress: () => void; children: React.ReactNode; style?: object }) {
  return (
    <Pressable onPress={onPress} style={style}>
      {on ? (
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.pill}>{children}</LinearGradient>
      ) : (
        <View style={[s.pill, { backgroundColor: colors.surface }]}>{children}</View>
      )}
    </Pressable>
  );
}

export function Btn({ label, onPress, kind = 'main' }: { label: string; onPress: () => void; kind?: 'main' | 'ghost' | 'danger' }) {
  if (kind === 'main') {
    return (
      <Pressable onPress={onPress}>
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>
          <Text style={[s.btnText, { color: '#fff' }]}>{label}</Text>
        </LinearGradient>
      </Pressable>
    );
  }
  const bg = kind === 'danger' ? colors.danger : colors.surface;
  const fg = kind === 'danger' ? '#fff' : colors.text;
  return (
    <Pressable onPress={onPress} style={[s.btn, { backgroundColor: bg }]}>
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

// Hazır süreler (dk). Yazmak yok: seç ya da +5/−5 ile ayarla.
const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120, 180];

// "Ne kadar sürdü?" penceresi (süreli görev bitince)
export function MinutesModal({
  task, initial, onSave, onUndo, onClose,
}: { task: Task | null; initial: number | null; onSave: (m: number) => void; onUndo: () => void; onClose: () => void }) {
  const [m, setM] = useState(30);
  useEffect(() => setM(initial && initial > 0 ? initial : 30), [task, initial]);
  const step = (d: number) => setM((v) => Math.min(1440, Math.max(5, v + d)));
  return (
    <Sheet visible={!!task} onClose={onClose}>
      <Text style={s.title}>{task?.name}</Text>
      <Text style={s.sub}>Ne kadar sürdü?</Text>
      <View style={s.stepper}>
        <Pressable onPress={() => step(-5)} style={s.stepBtn}><Text style={s.stepText}>−5</Text></Pressable>
        <Text style={s.big}>{fmtMinutes(m)}</Text>
        <Pressable onPress={() => step(5)} style={s.stepBtn}><Text style={s.stepText}>+5</Text></Pressable>
      </View>
      <View style={s.chips}>
        {DURATIONS.map((q) => (
          <Pill key={q} on={m === q} onPress={() => setM(q)}>
            <Text style={[s.chipText, m === q && { color: '#fff' }]}>{fmtMinutes(q)}</Text>
          </Pill>
        ))}
      </View>
      <Btn label="Kaydet" onPress={() => onSave(m)} />
      {initial !== null && <Btn label="Yapılmadı olarak geri al" kind="ghost" onPress={onUndo} />}
    </Sheet>
  );
}

// ---- Saat çarkı (telefonlardaki alarm saati gibi: aşağı/yukarı kaydırarak seç) ----
const ITEM = 46;
const ROWS = 5;
const pad = (n: number) => String(n).padStart(2, '0');

function Wheel({ values, value, onChange }: { values: number[]; value: number; onChange: (v: number) => void }) {
  const ref = useRef<ScrollView>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const placed = useRef(false);
  const [idx, setIdx] = useState(Math.max(0, values.indexOf(value)));
  const clamp = (i: number) => Math.min(values.length - 1, Math.max(0, i));

  // Dışarıdan değer değişirse (örn. pencere yeniden açıldı) çarkı oraya getir
  useEffect(() => {
    const i = Math.max(0, values.indexOf(value));
    setIdx(i);
    ref.current?.scrollTo({ y: i * ITEM, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const settle = (y: number) => {
    const i = clamp(Math.round(y / ITEM));
    ref.current?.scrollTo({ y: i * ITEM, animated: true });
    setIdx(i);
    if (values[i] !== value) onChange(values[i]);
  };

  return (
    <View style={{ height: ITEM * ROWS, flex: 1 }}>
      <View pointerEvents="none" style={s.band} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        snapToInterval={ITEM}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: ITEM * Math.floor(ROWS / 2) }}
        onContentSizeChange={() => {
          if (!placed.current) { placed.current = true; ref.current?.scrollTo({ y: Math.max(0, values.indexOf(value)) * ITEM, animated: false }); }
        }}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          setIdx(clamp(Math.round(y / ITEM)));
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => settle(y), 120); // kaydırma durunca en yakın değere oturt
        }}
      >
        {values.map((v, i) => (
          <Pressable key={v} onPress={() => { ref.current?.scrollTo({ y: i * ITEM, animated: true }); setIdx(i); onChange(v); }}>
            <View style={{ height: ITEM, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={[s.wheelText, i === idx ? s.wheelOn : { opacity: Math.max(0.25, 1 - Math.abs(i - idx) * 0.3) }]}>{pad(v)}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

function TimeWheel({ time, onChange }: { time: string; onChange: (t: string) => void }) {
  const [h, m] = time.split(':').map(Number);
  return (
    <View style={s.wheelBox}>
      <Wheel values={HOURS} value={h} onChange={(v) => onChange(`${pad(v)}:${pad(m)}`)} />
      <Text style={s.colon}>:</Text>
      <Wheel values={MINUTES} value={m} onChange={(v) => onChange(`${pad(h)}:${pad(v)}`)} />
    </View>
  );
}

// ---- Tekrar seçenekleri ----
type Repeat = 'daily' | 'weekdays' | 'weekend' | 'custom' | 'once';
const REPEATS: { id: Repeat; label: string; days: string }[] = [
  { id: 'daily', label: 'Her gün', days: '1234567' },
  { id: 'weekdays', label: 'Hafta içi', days: '12345' },
  { id: 'weekend', label: 'Hafta sonu', days: '67' },
  { id: 'custom', label: 'Günleri seç', days: '' },
  { id: 'once', label: 'Tek seferlik', days: '' },
];
const DAY_NAMES = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
// days: "1234567" gibi gün numaraları. undefined = her gün, '' = özel (günler seçilmedi).
// 'once' (tek seferlik) ayrı bir alanda tutulur: remindOnce + remindDate.
const repeatOf = (days: string | undefined): Repeat => {
  const d = [...(days ?? '1234567')].sort().join('');
  return REPEATS.find((r) => r.id !== 'custom' && r.id !== 'once' && r.days === d)?.id ?? 'custom';
};
export const repeatLabel = (t: { remindDays?: string; remindOnce?: boolean | null }) => {
  if (t.remindOnce) return 'Tek seferlik';
  const r = repeatOf(t.remindDays);
  if (r !== 'custom') return REPEATS.find((x) => x.id === r)!.label;
  return [...(t.remindDays ?? '')].sort().map((d) => DAY_NAMES[Number(d) - 1]).join(' ');
};

// 'tek' arayüzde ayrı tür görünür; kaydedilirken kind 'tap' + tek: true olur (App.tsx)
const KINDS: { id: TaskKind | 'tek'; title: string; desc: string }[] = [
  { id: 'timed', title: 'Süreli görev', desc: 'Her gün tekrarlar; bitirince ne kadar sürdüğünü seçersin (örn. 45 dk)' },
  { id: 'tap', title: 'Süresiz görev', desc: 'Her gün tekrarlar; süre tutulmaz, dokununca tamamlanır' },
  { id: 'tek', title: 'Tek seferlik iş', desc: 'Örn. birini aramak: yapılana kadar her gün en üstte bekler, saati geçse de kaybolmaz; yapınca biter' },
];

// ---- Tek seferlik hatırlatıcı ----
// "Tek seferlik" seçilince başka hiçbir seçenek gerekmez: bildirim, saatin sıradaki gelişinde bir kez çalar.
// Tarih elle tutulmadıysa otomatik: saat bugün henüz geçmediyse bugün, geçtiyse yarın.
const nextOnceDate = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return dateKey(d);
};
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const dateLabel = (k: string) => {
  const d = parseKey(k);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

// Görev ekle / düzenle
export function TaskModal({
  visible, task, onSave, onDelete, onClose,
}: {
  visible: boolean; task: Task | null;
  onSave: (name: string, kind: TaskKind | 'tek', color: string, cat: string | undefined, remind: string | null, remindDays: string, remindOnce: boolean | null, remindDate: string | null) => void;
  onDelete: () => void; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<TaskKind | 'tek'>('timed');
  const [color, setColor] = useState(TASK_COLORS[0]);
  const [cat, setCat] = useState<string | undefined>(undefined);
  const [remindOn, setRemindOn] = useState(false);
  const [time, setTime] = useState('09:00');
  const [repeat, setRepeat] = useState<Repeat>('daily');
  const [days, setDays] = useState<string>('1234567');
  const [onceDate, setOnceDate] = useState<string>(''); // tek seferlik hatırlatıcının günü (YYYY-MM-DD)
  const [onceAuto, setOnceAuto] = useState(true); // tarih otomatik mi (elle oynatıldı mı)
  useEffect(() => {
    if (!visible) return;
    setName(task?.name ?? '');
    setKind(task?.tek ? 'tek' : task?.kind ?? 'timed');
    setColor(task?.color ?? TASK_COLORS.find((c) => !getState().tasks.some((t) => !t.archived && t.color === c)) ?? TASK_COLORS[0]);
    setCat(task?.cat);
    setRemindOn(!!task?.remind);
    setTime(task?.remind ?? '09:00');
    setDays(task?.remindDays || '1234567');
    setRepeat(task?.remindOnce ? 'once' : repeatOf(task?.remindDays));
    setOnceDate(task?.remindDate || nextOnceDate(task?.remind ?? '09:00'));
    setOnceAuto(!task?.remindDate);
  }, [visible, task]);

  const pickRepeat = (r: Repeat) => {
    setRepeat(r);
    if (r === 'once') {
      setOnceDate(nextOnceDate(time));
      setOnceAuto(true);
      return;
    }
    const def = REPEATS.find((x) => x.id === r)!.days;
    if (def) setDays(def);
    else if (!days || days === '1234567') setDays('1'); // özel: en az bir gün seçili başlasın
  };
  const toggleDay = (n: number) => {
    const set = new Set(days.split(''));
    const k = String(n);
    if (set.has(k)) { if (set.size > 1) set.delete(k); } else set.add(k);
    setDays([...set].sort().join(''));
  };
  // Saat değişince otomatik seçilmiş tek seferlik tarih değişir; elle oynatılan tarih korunur
  const changeTime = (t: string) => {
    setTime(t);
    if (repeat === 'once' && onceAuto) setOnceDate(nextOnceDate(t));
  };
  const moveOnceDate = (n: number) => {
    setOnceDate(addDays(onceDate, n));
    setOnceAuto(false);
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.title}>{task ? 'Görevi düzenle' : 'Yeni görev'}</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Görev adı" placeholderTextColor={colors.textSoft} style={s.input} maxLength={40} />

      <Text style={s.sub}>Görev türü</Text>
      {KINDS.map((k) => (
        <Pill key={k.id} on={kind === k.id} onPress={() => setKind(k.id)}>
          <View style={{ flex: 1 }}>
            <Text style={[s.kindTitle, kind === k.id && { color: '#fff' }]}>{k.title}</Text>
            <Text style={[s.kindDesc, kind === k.id && { color: colors.text }]}>{k.desc}</Text>
          </View>
        </Pill>
      ))}

      <Text style={s.sub}>Renk</Text>
      <View style={s.chips}>
        {TASK_COLORS.map((c) => (
          <Pressable key={c} onPress={() => setColor(c)} style={[s.dot, { backgroundColor: c }, color === c && s.dotOn]} />
        ))}
      </View>

      <Text style={s.sub}>Kategori</Text>
      <View style={s.chips}>
        {CATEGORIES.map((c) => (
          <Pill key={c} on={cat === c} onPress={() => setCat(cat === c ? undefined : c)}>
            <Text style={[s.chipText, cat === c && { color: '#fff' }]}>{c}</Text>
          </Pill>
        ))}
      </View>

      <Text style={s.sub}>Hatırlatıcı</Text>
      <View style={s.row}>
        <Pill style={{ flex: 1 }} on={!remindOn} onPress={() => setRemindOn(false)}>
          <Text style={[s.chipText, !remindOn && { color: '#fff' }, { flex: 1, textAlign: 'center' }]}>Kapalı</Text>
        </Pill>
        <Pill style={{ flex: 1 }} on={remindOn} onPress={() => setRemindOn(true)}>
          <Text style={[s.chipText, remindOn && { color: '#fff' }, { flex: 1, textAlign: 'center' }]}>Bildirim gelsin</Text>
        </Pill>
      </View>

      {remindOn && (
        <>
          <Text style={s.sub}>Saat</Text>
          <TimeWheel time={time} onChange={changeTime} />

          <Text style={s.sub}>Tekrar</Text>
          <View style={s.chips}>
            {REPEATS.map((r) => (
              <Pill key={r.id} on={repeat === r.id} onPress={() => pickRepeat(r.id)}>
                <Text style={[s.chipText, repeat === r.id && { color: '#fff' }]}>{r.label}</Text>
              </Pill>
            ))}
          </View>
          {repeat === 'custom' && (
            <View style={s.chips}>
              {DAY_NAMES.map((d, i) => (
                <Pill key={d} on={days.includes(String(i + 1))} onPress={() => toggleDay(i + 1)}>
                  <Text style={[s.chipText, days.includes(String(i + 1)) && { color: '#fff' }]}>{d}</Text>
                </Pill>
              ))}
            </View>
          )}
          {repeat === 'once' && (
            <>
              <Text style={s.sub}>Bir kez: {dateLabel(onceDate)}</Text>
              <View style={s.row}>
                <Pressable onPress={() => moveOnceDate(-1)} style={s.onceBtn}><Text style={s.onceBtnText}>◀</Text></Pressable>
                <Pressable onPress={() => moveOnceDate(1)} style={s.onceBtn}><Text style={s.onceBtnText}>▶</Text></Pressable>
              </View>
              <Text style={[s.sub, { fontSize: 12 }]}>Bu bildirim yalnız bir kez çalar, sonra tekrarlanmaz.</Text>
            </>
          )}
          <Text style={[s.sub, { fontSize: 12 }]}>Bildirim yalnızca telefondaki Takvim uygulamasında çalışır.</Text>
        </>
      )}

      <Btn
        label="Kaydet"
        onPress={() => {
          if (!name.trim()) return;
          const once = remindOn && repeat === 'once';
          onSave(
            name, kind, color, cat,
            remindOn ? time : null,
            remindOn ? (once ? '' : days) : '1234567',
            once ? true : null,
            once ? onceDate : null,
          );
        }}
      />
      {task && <Btn label="Görevi sil" kind="danger" onPress={onDelete} />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,34,40,0.22)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: 'rgba(255,255,255,0.66)', borderRadius: 26, padding: 20, maxHeight: '92%', maxWidth: 440, width: '100%', alignSelf: 'center' },
  title: { fontSize: 22, fontWeight: '900', color: colors.text },
  sub: { fontSize: 14, color: colors.textSoft, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 16, borderRadius: 16 },
  chipText: { fontWeight: '800', fontSize: 15, color: colors.text },
  onceBtn: { width: 44, height: 36, borderRadius: 10, backgroundColor: colors.surface, justifyContent: 'center' },
  onceBtnText: { fontSize: 17, fontWeight: '900', color: colors.text },
  kindTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  kindDesc: { fontSize: 13, color: colors.textSoft, marginTop: 2, lineHeight: 18 },
  input: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, fontSize: 18, color: colors.text },
  btn: { borderRadius: 18, paddingVertical: 15, alignItems: 'center' },
  btnText: { fontSize: 16, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stepBtn: { backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 20 },
  stepText: { fontSize: 18, fontWeight: '900', color: colors.accent },
  big: { fontSize: 32, fontWeight: '900', color: colors.text },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent' },
  dotOn: { borderColor: colors.text },
  wheelBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: 10, overflow: 'hidden' },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM * Math.floor(ROWS / 2), height: ITEM, backgroundColor: accentA(0.12), borderRadius: 12 },
  wheelText: { fontSize: 24, fontWeight: '700', color: colors.text },
  wheelOn: { fontSize: 30, fontWeight: '900', color: colors.accent },
  colon: { fontSize: 30, fontWeight: '900', color: colors.accent, paddingHorizontal: 4 },
});



