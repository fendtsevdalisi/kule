import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors, tint } from './theme';

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

// Sayıyı 0'dan (ya da önceki değerden) hedefe yumuşakça sayar
export function useCountUp(target: number, dur = 900, delay = 0) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    let raf = 0;
    let start = 0;
    const a = from.current;
    const tick = (ts: number) => {
      if (!start) start = ts + delay;
      const p = Math.min(1, Math.max(0, (ts - start) / dur));
      const cur = a + (target - a) * ease(p);
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = target;
    };
  }, [target, dur, delay]);
  return v;
}

// Tek bir çubuğun yükselişi
function Grow({ h, delay, style }: { h: number; delay: number; style: object }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    a.setValue(0);
    Animated.timing(a, { toValue: 1, duration: 620, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [h, delay, a]);
  return <Animated.View style={[style, { height: a.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }]} />;
}

// Özet kutusundaki mini çubuk grafik (soldan sağa sırayla yükselir)
export function MiniBars({ values, color, height = 46, max }: { values: number[]; color: string; height?: number; max?: number }) {
  const m = Math.max(1, max ?? Math.max(...values, 0));
  return (
    <View style={[st.mini, { height }]}>
      {values.map((v, i) => {
        const h = v > 0 ? Math.max(3, (v / m) * height) : 2;
        const last = i === values.length - 1;
        return (
          <Grow
            key={i}
            h={h}
            delay={120 + i * 22}
            style={{ flex: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: color, opacity: v > 0 ? (last ? 1 : 0.42 + 0.5 * (i / values.length)) : 0.18 }}
          />
        );
      })}
    </View>
  );
}

// Günlük çubuk grafik: üzerine gelince/dokununca değer balonu; kesikli çizgi = ortalama
export function DayBars({ values, labels, color, height = 220, fmt, avgLabel = 'ort.' }: { values: number[]; labels: string[]; color: string; height?: number; fmt: (n: number) => string; avgLabel?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  const nice = niceMax(max);
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const step = Math.max(1, Math.ceil(values.length / 8));
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 44, height, justifyContent: 'space-between' }}>
          {[1, 0.5, 0].map((f) => (
            <Text key={f} style={st.axis}>{fmt(Math.round(nice * f))}</Text>
          ))}
        </View>
        <View style={{ flex: 1, height }}>
          {[0, 0.5, 1].map((f) => (
            <View key={f} style={[st.grid, { top: f * height }]} />
          ))}
          {avg > 0 && (
            <View style={[st.avg, { bottom: (avg / nice) * height }]}>
              <Text style={st.avgText}>{avgLabel} {fmt(Math.round(avg))}</Text>
            </View>
          )}
          <View style={st.cols}>
            {values.map((v, i) => {
              const on = hover === i;
              return (
                <Pressable
                  key={i}
                  onHoverIn={() => setHover(i)}
                  onHoverOut={() => setHover((h) => (h === i ? null : h))}
                  onPress={() => setHover(on ? null : i)}
                  style={st.col}
                >
                  {on && (
                    <View style={[st.tip, { bottom: Math.min(height - 34, (v / nice) * height + 8) }]}>
                      <Text style={st.tipVal}>{fmt(v)}</Text>
                      <Text style={st.tipLbl}>{labels[i]}</Text>
                    </View>
                  )}
                  <Grow
                    h={v > 0 ? Math.max(3, (v / nice) * height) : 2}
                    delay={80 + i * 18}
                    style={{ width: '72%', maxWidth: 26, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: color, opacity: hover === null || on ? (v > 0 ? 0.92 : 0.2) : 0.35 }}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginLeft: 44, marginTop: 6 }}>
        {labels.map((l, i) => (
          <Text key={i} style={[st.xl, { flex: 1 }]} numberOfLines={1}>{i % step === 0 || i === labels.length - 1 ? l : ''}</Text>
        ))}
      </View>
    </View>
  );
}

const niceMax = (m: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(m)));
  for (const k of [1, 1.5, 2, 3, 5, 10]) if (k * p >= m) return k * p;
  return 10 * p;
};

// Yarım daire hedef göstergesi (dolarak açılır)
export function Gauge({ value, color, size = 220, children }: { value: number; color: string; size?: number; children?: React.ReactNode }) {
  const p = useCountUp(Math.max(0, Math.min(1, value)), 1300, 150);
  const r = size / 2 - 14;
  const cx = size / 2;
  const cy = size / 2;
  const L = Math.PI * r;
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const ang = Math.PI * (1 - p);
  const kx = cx + r * Math.cos(ang);
  const ky = cy - r * Math.sin(ang);
  return (
    <View style={{ width: size, height: size / 2 + 18, alignItems: 'center' }}>
      <Svg width={size} height={size / 2 + 18}>
        <Defs>
          <LinearGradient id="gg" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity="0.55" />
            <Stop offset="1" stopColor={color} />
          </LinearGradient>
        </Defs>
        {Array.from({ length: 31 }, (_, i) => {
          const a = Math.PI * (1 - i / 30);
          const r1 = r + 9;
          const r2 = r + (i % 5 === 0 ? 14 : 12);
          return <Path key={i} d={`M ${cx + r1 * Math.cos(a)} ${cy - r1 * Math.sin(a)} L ${cx + r2 * Math.cos(a)} ${cy - r2 * Math.sin(a)}`} stroke={colors.gridStrong} strokeWidth={i % 5 === 0 ? 2 : 1} />;
        })}
        <Path d={arc} stroke="rgba(31,77,59,0.12)" strokeWidth={16} strokeLinecap="round" fill="none" />
        <Path d={arc} stroke="url(#gg)" strokeWidth={16} strokeLinecap="round" fill="none" strokeDasharray={`${L} ${L}`} strokeDashoffset={L * (1 - p)} />
        {p > 0.01 && <Circle cx={kx} cy={ky} r={9} fill="#fff" stroke={color} strokeWidth={4} />}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 }]}>{children}</View>
    </View>
  );
}

// İçerik yumuşakça belirir (kartlar sırayla gelir)
export function FadeIn({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: object }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 480, delay, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [a, delay]);
  return (
    <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// Yatay ilerleme çubuğu (dolarak)
export function Progress({ value, color, height = 8 }: { value: number; color: string; height?: number }) {
  const p = useCountUp(Math.max(0, Math.min(1, value)), 1000, 200);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: tint(0.12), overflow: 'hidden' }}>
      <View style={{ width: `${p * 100}%`, height: '100%', borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

const st = StyleSheet.create({
  mini: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  axis: { fontSize: 11, fontWeight: '600', color: colors.textSoft, textAlign: 'right', paddingRight: 8, marginVertical: -7 },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.grid },
  avg: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: tint(0.38) },
  avgText: { position: 'absolute', right: 0, top: -18, fontSize: 11, fontWeight: '800', color: colors.accent2, backgroundColor: 'rgba(255,255,255,0.7)', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  cols: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  col: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  tip: { position: 'absolute', zIndex: 5, backgroundColor: colors.cta, borderRadius: 10, paddingVertical: 5, paddingHorizontal: 9, alignItems: 'center', minWidth: 64 },
  tipVal: { color: '#fff', fontSize: 13, fontWeight: '800' },
  tipLbl: { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '600' },
  xl: { fontSize: 10.5, fontWeight: '600', color: colors.textSoft, textAlign: 'center' },
});
