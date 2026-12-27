import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { currentBackground, GUNLUK, DEFAULT_BLUR, OVERLAY, OVERLAY_PALE, TEMA } from './theme';

// Zemin: yüklenmiş/seçilmiş resim varsa o, yoksa temanın çizimi (Orman: sisli dağlar, Akşam: sıcak ışıklı oda).
// Web'de hafif bulanıklaştırılır; cam paneller arkasında manzara seçilsin ama yazıyı bastırmasın.
export function Backdrop({ pale = false }: { pale?: boolean }) {
  const web = Platform.OS === 'web';
  const [image, setImage] = useState(currentBackground);
  useEffect(() => {
    if (!web || TEMA.bg !== GUNLUK) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      setImage(currentBackground());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, Math.max(1000, midnight.getTime() - Date.now()));
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [web]);
  const px = TEMA.blur ?? DEFAULT_BLUR;
  const blurStyle = web && px > 0 ? ({ filter: `blur(${px}px)`, transform: [{ scale: 1.06 }] } as object) : null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, blurStyle]}>
        {TEMA.id === 'aksam' ? <Room /> : <Mountains />}
        {image && web && (
          <View style={[StyleSheet.absoluteFill, { backgroundImage: `url("${image}")`, backgroundSize: 'cover', backgroundPosition: 'center' } as object]} />

        )}
      </View>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: pale ? OVERLAY_PALE : OVERLAY }]} />
    </View>
  );
}

function Mountains() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#173F37" />
          <Stop offset="0.45" stopColor="#3C6E62" />
          <Stop offset="0.72" stopColor="#8DB09E" />
          <Stop offset="1" stopColor="#5C8A77" />
        </LinearGradient>
        <RadialGradient id="sun" cx="0.8" cy="0.3" r="0.45">
          <Stop offset="0" stopColor="#F2B784" stopOpacity="0.85" />
          <Stop offset="0.35" stopColor="#D99A6C" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#D99A6C" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="cool" cx="0.12" cy="0.2" r="0.5">
          <Stop offset="0" stopColor="#5FA79A" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#5FA79A" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E6F0EA" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#E6F0EA" stopOpacity="0.38" />
          <Stop offset="1" stopColor="#E6F0EA" stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="r1" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#7FA596" /><Stop offset="1" stopColor="#5E8878" /></LinearGradient>
        <LinearGradient id="r2" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#4C7B69" /><Stop offset="1" stopColor="#2F5C4C" /></LinearGradient>
        <LinearGradient id="r3" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2C5646" /><Stop offset="1" stopColor="#1A3B30" /></LinearGradient>
        <LinearGradient id="r4" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#173529" /><Stop offset="1" stopColor="#0C211A" /></LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="1600" height="1000" fill="url(#sky)" />
      <Rect x="0" y="0" width="1600" height="1000" fill="url(#cool)" />
      <Rect x="0" y="0" width="1600" height="1000" fill="url(#sun)" />
      <Path d="M0 560 L120 470 L210 520 L330 400 L430 470 L520 430 L640 330 L760 440 L860 400 L980 300 L1090 410 L1180 370 L1300 280 L1420 390 L1520 350 L1600 400 L1600 1000 L0 1000 Z" fill="url(#r1)" opacity={0.8} />
      <Rect x="0" y="470" width="1600" height="140" fill="url(#mist)" />
      <Path d="M0 650 L90 590 L200 630 L300 540 L380 590 L470 520 L560 600 L700 500 L820 610 L930 560 L1050 620 L1160 520 L1260 590 L1380 540 L1480 610 L1600 560 L1600 1000 L0 1000 Z" fill="url(#r2)" opacity={0.92} />
      <Rect x="0" y="600" width="1600" height="120" fill="url(#mist)" opacity={0.8} />
      <Path d="M0 760 C120 700 220 720 320 690 C430 655 520 720 640 700 C760 680 820 640 940 670 C1060 700 1150 740 1270 700 C1390 660 1500 690 1600 680 L1600 1000 L0 1000 Z" fill="url(#r3)" />
      <Path d="M0 860 C160 820 300 850 460 830 C620 810 760 870 920 850 C1080 830 1240 800 1400 830 C1490 845 1560 840 1600 835 L1600 1000 L0 1000 Z" fill="url(#r4)" />
      <Path d="M90 846 l14 -46 l14 46 Z M150 840 l11 -36 l11 36 Z M1210 822 l15 -52 l15 52 Z M1270 828 l11 -38 l11 38 Z M1330 830 l13 -44 l13 44 Z M560 836 l10 -34 l10 34 Z" fill="#0B1E17" opacity={0.85} />
      <Ellipse cx="800" cy="1000" rx="900" ry="120" fill="#081A13" opacity={0.5} />
    </Svg>
  );
}

// Akşam: ahşap zeminli, abajur ve pencere ışığı olan sıcak bir oda (bulanık görünür)
function Room() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3A2A20" />
          <Stop offset="0.6" stopColor="#6A4A36" />
          <Stop offset="1" stopColor="#4A3325" />
        </LinearGradient>
        <LinearGradient id="win" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F6DCC0" />
          <Stop offset="1" stopColor="#D9A57E" />
        </LinearGradient>
        <RadialGradient id="lamp" cx="0.82" cy="0.42" r="0.35">
          <Stop offset="0" stopColor="#FFC58E" stopOpacity="0.95" />
          <Stop offset="0.4" stopColor="#E89A62" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#E89A62" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="spill" cx="0.22" cy="0.35" r="0.5">
          <Stop offset="0" stopColor="#F3D2B0" stopOpacity="0.7" />
          <Stop offset="1" stopColor="#F3D2B0" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7A5338" />
          <Stop offset="1" stopColor="#3E2819" />
        </LinearGradient>
        <LinearGradient id="sofa" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#B9A592" />
          <Stop offset="1" stopColor="#8A7663" />
        </LinearGradient>
        <LinearGradient id="cab" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8C6244" />
          <Stop offset="1" stopColor="#5E3F2A" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="1600" height="1000" fill="url(#wall)" />
      {/* Pencere ve dışarıdan gelen ışık */}
      <Rect x="170" y="110" width="420" height="470" rx="6" fill="url(#win)" opacity={0.85} />
      <Path d="M380 110 V580 M170 345 H590" stroke="#5A3E2C" strokeWidth={10} opacity={0.6} />
      <Rect x="0" y="0" width="1600" height="1000" fill="url(#spill)" />
      {/* Duvar paneli çizgileri */}
      <Path d="M760 120 V640 M820 120 V640 M880 120 V640 M940 120 V640 M1000 120 V640" stroke="#2C1F17" strokeWidth={3} opacity={0.35} />
      {/* Zemin */}
      <Path d="M0 700 H1600 V1000 H0 Z" fill="url(#floor)" />
      <Path d="M0 760 H1600 M0 830 H1600 M0 910 H1600" stroke="#2E1D12" strokeWidth={2} opacity={0.35} />
      {/* TV ünitesi */}
      <Rect x="640" y="600" width="520" height="110" rx="10" fill="url(#cab)" />
      <Rect x="700" y="380" width="400" height="210" rx="8" fill="#1E1611" opacity={0.85} />
      {/* Kanepe */}
      <Rect x="120" y="640" width="470" height="170" rx="40" fill="url(#sofa)" />
      <Rect x="100" y="600" width="90" height="210" rx="36" fill="#A08C78" />
      <Rect x="540" y="600" width="90" height="210" rx="36" fill="#A08C78" />
      <Rect x="210" y="590" width="150" height="90" rx="26" fill="#D7C6B4" opacity={0.9} />
      {/* Sehpa */}
      <Ellipse cx="900" cy="880" rx="230" ry="46" fill="#6E4A31" />
      <Rect x="840" y="830" width="40" height="34" rx="8" fill="#E9DED2" opacity={0.85} />
      {/* Abajur */}
      <Path d="M1290 840 V420" stroke="#2A1D14" strokeWidth={8} />
      <Path d="M1215 330 H1365 L1335 430 H1245 Z" fill="#F1C998" />
      <Rect x="0" y="0" width="1600" height="1000" fill="url(#lamp)" />
      {/* Saksı bitkisi */}
      <Rect x="1440" y="700" width="90" height="110" rx="14" fill="#5A3B27" />
      <Path d="M1485 700 C1440 600 1400 560 1390 500 M1485 700 C1500 590 1540 540 1560 470 M1485 700 C1470 610 1480 540 1470 460 M1485 700 C1520 640 1580 620 1600 600" stroke="#2F4A2A" strokeWidth={22} strokeLinecap="round" opacity={0.85} />
      <Ellipse cx="800" cy="1000" rx="900" ry="110" fill="#1A0F09" opacity={0.45} />
    </Svg>
  );
}
