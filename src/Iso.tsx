import { useEffect, useState } from 'react';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';
import { colors } from './theme';

export type Seg = { color: string; minutes: number; opacity?: number };

// #RRGGBB rengini f oranında açar (f>0) ya da koyulaştırır (f<0)
export function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f)),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

const TAP_H = 12;
const PX_PER_MIN = 1.3;

// Her tamamlanan görev, süresi kadar yükselen bir cam modül olarak kuleye eklenir.
export function IsoStack({ segs, size = 1 }: { segs: Seg[]; size?: number }) {
  const A = 46 * size;
  const MAX_H = 190 * size;
  const width = A * 2 + 30;
  const H = MAX_H + 2 * A + 26;
  const [p, setP] = useState(0);
  const key = segs.map((s) => `${s.minutes}${s.color}${s.opacity ?? 1}`).join('|');

  useEffect(() => {
    setP(0);
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setP(1 - Math.pow(1 - i / 16, 3));
      if (i >= 16) clearInterval(id);
    }, 24);
    return () => clearInterval(id);
  }, [key]);

  const total = segs.reduce((a, s) => a + s.minutes, 0);
  const ppm = PX_PER_MIN * size;
  const scale = total * ppm > MAX_H ? MAX_H / Math.max(total, 1) : ppm;
  const heights = segs.map((s) => (s.minutes > 0 ? Math.max(9 * size, s.minutes * scale) : TAP_H * size) * p);
  const cx = width / 2;
  const y0 = H - A - 10;
  let base = y0;
  const boxes = segs.map((s, i) => {
    const bottom = base;
    const top = base - heights[i];
    base = top;
    return { s, bottom, top };
  });
  const h = A / 2;

  return (
    <Svg width={width} height={H}>
      <Defs>
        <LinearGradient id="glassBase" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#CDEBDD" stopOpacity="0.62" />
          <Stop offset="0.55" stopColor="#6FA392" stopOpacity="0.26" />
          <Stop offset="1" stopColor="#12352B" stopOpacity="0.74" />
        </LinearGradient>
      </Defs>
      <Polygon points={`${cx},${y0 - h} ${cx + A},${y0} ${cx},${y0 + h} ${cx - A},${y0}`} fill="url(#glassBase)" stroke="#CDEBDD" strokeOpacity="0.7" />
      <Polygon points={`${cx - A},${y0} ${cx},${y0 + h} ${cx},${y0 + h + 6 * size} ${cx - A},${y0 + 6 * size}`} fill="#3E8A68" fillOpacity="0.7" stroke="#BFE6D2" strokeOpacity="0.45" />
      <Polygon points={`${cx + A},${y0} ${cx},${y0 + h} ${cx},${y0 + h + 6 * size} ${cx + A},${y0 + 6 * size}`} fill="#1C4236" fillOpacity="0.78" stroke="#A8DCC6" strokeOpacity="0.42" />
      {boxes.map(({ s, bottom, top }, i) => (
        <Box key={i} cx={cx} A={A} top={top} bottom={bottom} color={s.color} opacity={s.opacity ?? 1} />
      ))}
    </Svg>
  );
}

function Box({ cx, A, top, bottom, color, opacity }: { cx: number; A: number; top: number; bottom: number; color: string; opacity: number }) {
  const h = A / 2;
  return (
    <>
      <Polygon points={`${cx - A},${top} ${cx},${top + h} ${cx},${bottom + h} ${cx - A},${bottom}`} fill={shade(color, 0.2)} fillOpacity={0.48 * opacity} stroke="#FFE9B3" strokeOpacity={0.82 * opacity} strokeWidth={1.2} />
      <Polygon points={`${cx + A},${top} ${cx},${top + h} ${cx},${bottom + h} ${cx + A},${bottom}`} fill={shade(color, -0.26)} fillOpacity={0.42 * opacity} stroke="#A9D9F2" strokeOpacity={0.72 * opacity} strokeWidth={1.2} />
      <Polygon points={`${cx},${top - h} ${cx + A},${top} ${cx},${top + h} ${cx - A},${top}`} fill={shade(color, 0.48)} fillOpacity={0.58 * opacity} stroke="#FFF2D2" strokeOpacity={0.92 * opacity} strokeWidth={1.25} />
      <Polygon points={`${cx - A + 3},${top + 3} ${cx - 2},${top + h + 2} ${cx - 2},${bottom + h - 3} ${cx - A + 3},${bottom - 3}`} fill="#FFFFFF" fillOpacity={0.10 * opacity} />
    </>
  );
}

// Günün şehri: her görev kendi kulesi. Süresi uzun olan (büyük) görevler arkada, kısa olanlar önde durur.
// Zemin izometrik bir ızgaradır; en büyük kule arka köşeye, küçükler öne doğru dizilir.
export function IsoCity({ segs, size = 1 }: { segs: Seg[]; size?: number }) {
  const n = Math.max(1, segs.length);
  const k = Math.ceil(Math.sqrt(n));
  const T = Math.min(59 * size, 150 / k); // zemin karosunun yarı genişliği
  const A = Math.min(46 * size, T * 0.78); // kule yarı genişliği
  const MAX_H = 190 * size;
  const [p, setP] = useState(0);
  const key = segs.map((s) => `${s.minutes}${s.color}${s.opacity ?? 1}`).join('|');

  useEffect(() => {
    setP(0);
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setP(1 - Math.pow(1 - i / 16, 3));
      if (i >= 16) clearInterval(id);
    }, 24);
    return () => clearInterval(id);
  }, [key]);

  // Hücreler arkadan öne (gx+gy artan); en uzun süreli görev ilk (en arka) hücreye
  const cells: { gx: number; gy: number }[] = [];
  for (let gx = 0; gx < k; gx++) for (let gy = 0; gy < k; gy++) cells.push({ gx, gy });
  cells.sort((a, b) => a.gx + a.gy - (b.gx + b.gy) || a.gx - b.gx);
  const order = segs.map((s, i) => ({ s, i })).sort((a, b) => b.s.minutes - a.s.minutes || a.i - b.i);

  const pad = 14;
  const width = 2 * k * T + 2 * pad;
  const H = MAX_H + k * T + A + 2 * pad + 8 * size;
  const cx0 = width / 2; // (0,0) hücresinin yatay merkezi: ızgara yatayda ortalanır
  const gy0 = MAX_H + A / 2 + pad; // (0,0) hücresinin zemin merkezi
  const pos = (gx: number, gy: number) => ({ x: cx0 + (gx - gy) * T, y: gy0 + ((gx + gy) * T) / 2 });

  const total = Math.max(...segs.map((s) => s.minutes), 1);
  const ppm = 1.3 * size;
  const scale = total * ppm > MAX_H ? MAX_H / total : ppm;
  const TAP = 12 * size;

  const hT = T / 2;
  const top = pos(0, 0), right = pos(k - 1, 0), bottom = pos(k - 1, k - 1), left = pos(0, k - 1);
  const plate = `${top.x},${top.y - hT} ${right.x + T},${right.y} ${bottom.x},${bottom.y + hT} ${left.x - T},${left.y}`;
  const th = 6 * size;

  return (
    <Svg width={width} height={H}>
      <Defs>
        <LinearGradient id="glassBaseC" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#CDEBDD" stopOpacity="0.62" />
          <Stop offset="0.55" stopColor="#6FA392" stopOpacity="0.26" />
          <Stop offset="1" stopColor="#12352B" stopOpacity="0.74" />
        </LinearGradient>
      </Defs>
      <Polygon points={plate} fill="url(#glassBaseC)" stroke="#CDEBDD" strokeOpacity="0.7" />
      <Polygon points={`${left.x - T},${left.y} ${bottom.x},${bottom.y + hT} ${bottom.x},${bottom.y + hT + th} ${left.x - T},${left.y + th}`} fill="#3E8A68" fillOpacity="0.7" stroke="#BFE6D2" strokeOpacity="0.45" />
      <Polygon points={`${right.x + T},${right.y} ${bottom.x},${bottom.y + hT} ${bottom.x},${bottom.y + hT + th} ${right.x + T},${right.y + th}`} fill="#1C4236" fillOpacity="0.78" stroke="#A8DCC6" strokeOpacity="0.42" />
      {order.map(({ s }, j) => {
        const c = cells[j];
        const { x, y } = pos(c.gx, c.gy);
        const hgt = (s.minutes > 0 ? Math.max(9 * size, s.minutes * scale) : TAP) * p;
        return <Box key={j} cx={x} A={A} top={y - hgt} bottom={y} color={s.color} opacity={s.opacity ?? 1} />;
      })}
    </Svg>
  );
}
