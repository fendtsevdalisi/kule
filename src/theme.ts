import { Platform } from 'react-native';

// Temalar: "Orman" (yeşil dağ) ve "Akşam" (sıcak ev, bakır vurgu). Arayüz her temada şeffaf cam.
// Seçim cihazda saklanır (kule.tema), sayfa açılırken okunur; değişince sayfa yeniden yüklenir.
// Arka plan resmi: kule.bg (bu cihazda yüklenen, küçültülmüş JPEG) ya da tema.bg (sitedeki /bg/... resmi, cihazlar arası).
export type TemaId = 'orman' | 'aksam';
export type TemaKayit = { id: TemaId; bg?: string | null; blur?: number; u: number };
export const TEMA_KEY = 'kule.tema';
export const BG_KEY = 'kule.bg';

const ls = (): Storage | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};
export const TEMA: TemaKayit = (() => {
  try {
    const t = JSON.parse(ls()?.getItem(TEMA_KEY) || 'null');
    if (t && (t.id === 'orman' || t.id === 'aksam')) return t;
  } catch {}
  return { id: 'orman', bg: 'gunluk', u: 0 };
})();
// Günlük doğa resmi (15.11): tema.bg === 'gunluk' ise her gün sıradaki resim (public/bg/gunluk/01..30.jpg, Wikimedia Commons seçkin fotoğrafları).
export const GUNLUK = 'gunluk';
export const GUNLUK_SAYI = 30;
export const gunlukResim = (d = new Date()) => {
  const gun = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 10, 15)) / 86400000);
  const n = (((gun % GUNLUK_SAYI) + GUNLUK_SAYI) % GUNLUK_SAYI) + 1;
  return `/bg/gunluk/${String(n).padStart(2, '0')}.jpg`;
};
const temaBg = () => (TEMA.bg === GUNLUK ? gunlukResim() : TEMA.bg || null);
// Kullanılacak arka plan: önce bu cihazda yüklenen, yoksa temanın resmi (ya da günün resmi), yoksa çizim
export const currentBackground = (): string | null => {
  try {
    return ls()?.getItem(BG_KEY) || temaBg();
  } catch {
    return temaBg();
  }
};
export const BG_IMAGE = currentBackground();

// Arka plan varsayılan olarak net (bulanıklık yok); Ayarlar'dan değiştirilebilir
export const DEFAULT_BLUR = 0;

type Pal = {
  ink: string; inkRgb: string; accentRgb: string; text: string; textSoft: string; accent: string; accent2: string;
  base: string; panel: string; card: string; darkGlass: string; shadow: string; overlay: string; overlayPale: string;
  gradient: readonly [string, string]; heat: string[]; dark: { text: string; soft: string; faint: string; pill: string; pillLine: string; hover: string; ok: string; badge: string };
};
const PALS: Record<TemaId, Pal> = {
  orman: {
    ink: '#14231D', inkRgb: '31,77,59', accentRgb: '47,122,90', text: '#14231D', textSoft: '#5B6B64', accent: '#2F7A5A', accent2: '#245F47',
    base: '#1A3B30', panel: 'transparent', card: 'rgba(255,255,255,0.91)', darkGlass: 'rgba(15,45,36,0.82)', shadow: '#06170F',
    overlay: 'rgba(8,26,19,0.06)', overlayPale: 'rgba(8,26,19,0.06)',
    gradient: ['#4E9C78', '#2A6A4F'],
    heat: ['rgba(255,255,255,0.38)', 'rgba(170,214,190,0.60)', 'rgba(110,180,145,0.74)', 'rgba(60,140,104,0.84)', 'rgba(31,95,70,0.92)'],
    dark: { text: '#EEF5F1', soft: '#e0ece7', faint: '#b5cdc4', pill: 'rgba(86,170,128,0.42)', pillLine: 'rgba(170,235,200,0.38)', hover: 'rgba(255,255,255,0.08)', ok: '#7FD3A8', badge: '#BFEBD3' },
  },
  aksam: {
    ink: '#24160E', inkRgb: '92,54,30', accentRgb: '194,106,61', text: '#24170F', textSoft: '#6E5A4C', accent: '#C26A3D', accent2: '#9A4F2B',
    base: '#2A1C14', panel: 'transparent', card: 'rgba(255,250,246,0.91)', darkGlass: 'rgba(49,30,20,0.82)', shadow: '#140A05',
    overlay: 'rgba(20,12,8,0.06)', overlayPale: 'rgba(20,12,8,0.06)',
    gradient: ['#E0915F', '#B35E33'],
    heat: ['rgba(255,255,255,0.38)', 'rgba(236,196,170,0.62)', 'rgba(222,150,108,0.76)', 'rgba(194,106,61,0.86)', 'rgba(140,70,36,0.92)'],
    dark: { text: '#FBF1E9', soft: '#f5e7db', faint: '#dac5b8', pill: 'rgba(214,128,80,0.42)', pillLine: 'rgba(255,200,165,0.40)', hover: 'rgba(255,255,255,0.08)', ok: '#F2A979', badge: '#F6D2BB' },
  },
};
const P = PALS[TEMA.id];
// Sayfa yüklenirken (resim/çizim gelmeden) zemin temanın rengiyle başlasın
if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.style.background = P.base;

// Temanın koyu rengiyle saydam ton (çizgiler, izler, ince zeminler)
export const tint = (a: number) => `rgba(${P.inkRgb},${a})`;
// Temanın vurgu rengiyle saydam ton
export const accentA = (a: number) => `rgba(${P.accentRgb},${a})`;

export const colors = {
  bg: '#E6EEE9',
  base: P.base,
  card: P.card,
  surface: accentA(0.1),
  line: tint(0.16),
  text: P.text,
  textSoft: P.textSoft,
  accent: P.accent,
  accent2: P.accent2,
  onAccent: '#FFFFFF',
  ink: P.ink,
  cta: P.ink,
  onInk: '#FFFFFF',
  danger: '#C64B4B',
  good: P.accent,
  gap: 'rgba(255,255,255,0.30)',
  grid: tint(0.08),
  gridStrong: tint(0.22),
};
export const dark = P.dark;
// Kart dışında, doğrudan arka plan resminin üstünde duran yazılar (sayfa başlıkları): açık renk + hafif gölge
const bgShadow = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;
export const onBg = { color: '#FFFFFF', ...bgShadow } as const;
export const onBgSoft = { color: 'rgba(255,255,255,0.86)', ...bgShadow } as const;
export const OVERLAY = P.overlay;
export const OVERLAY_PALE = P.overlayPale;

export const IMPORTANT = '#C94F56';
export const IMPORTANT_BG = 'rgba(201,79,86,0.10)';
export const GRADIENT = P.gradient;
export const BG_GRADIENT = ['#DCE8E1', '#CFDFD6', '#E4ECE7'] as const;
export const HEAT = P.heat;
export const TASK_COLORS = ['#2A78D6', '#EB6834', '#1BAF7A', '#6250D6', '#E87BA4'];
export const LEGACY_COLORS: Record<string, string> = {
  '#3987E5': '#2A78D6', '#D95926': '#EB6834', '#199E70': '#1BAF7A', '#9085E9': '#6250D6', '#D55181': '#E87BA4',
  '#72A8D6': '#2A78D6', '#E18A63': '#EB6834', '#78B79B': '#1BAF7A', '#B49BE0': '#6250D6', '#D887A5': '#E87BA4',
};

const blur = (px: number) => (Platform.OS === 'web' ? ({ backdropFilter: `blur(${px}px) saturate(140%)`, WebkitBackdropFilter: `blur(${px}px) saturate(140%)` } as object) : null);

export const lift = {
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.58)',
  shadowColor: P.shadow,
  shadowOpacity: 0.05,
  shadowRadius: 9,
  shadowOffset: { width: 0, height: 8 },
  elevation: 2,
  ...blur(12),
} as const;

// Geniş ekran (masaüstü) düzeni
export const WIDE_MIN = 900;
export const RADIUS = 24;
// İçerik alanı: tamamen şeffaf (arka plan resmi kartların arasında net görünür)
export const glassPanel = {
  backgroundColor: P.panel,
  borderRadius: 28,
} as const;
// Koyu cam: yan menü, üst çubuk
export const darkGlass = {
  backgroundColor: P.darkGlass,
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.13)',
  shadowColor: P.shadow,
  shadowOpacity: 0.25,
  shadowRadius: 26,
  shadowOffset: { width: 0, height: 12 },
  ...blur(14),
} as const;
export const MENU_ON = 'rgba(255,255,255,0.78)';
// Web'de 2 sütunlu ızgara; başlık/özet satırları tüm genişliği kaplar (gridSpan)
export const gridTwo = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', alignItems: 'start', columnGap: 16 } as object;
export const gridSpan = { gridColumn: '1 / -1' } as object;
// Web için kısa yumuşak geçiş ve üzerine gelince hafif yükselme
export const webHover = Platform.OS === 'web' ? ({ transitionProperty: 'transform, background-color, box-shadow, opacity', transitionDuration: '180ms' } as object) : {};
