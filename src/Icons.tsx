import Svg, { Path, Circle, Rect } from 'react-native-svg';

type P = { size?: number; color?: string };

export const IconHome = ({ size = 24, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Rect x={3} y={3} width={7} height={7} rx={2} />
    <Rect x={14} y={3} width={7} height={7} rx={2} />
    <Rect x={3} y={14} width={7} height={7} rx={2} />
    <Rect x={14} y={14} width={7} height={7} rx={2} />
  </Svg>
);
export const IconChart = ({ size = 24, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Svg>
);
export const IconList = ({ size = 24, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M9 6h12M9 12h12M9 18h12" />
    <Circle cx={4.5} cy={6} r={1.2} fill={color} />
    <Circle cx={4.5} cy={12} r={1.2} fill={color} />
    <Circle cx={4.5} cy={18} r={1.2} fill={color} />
  </Svg>
);
export const IconCheck = ({ size = 18, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);
export const IconPlus = ({ size = 28, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round">
    <Path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconFlame = ({ size = 18, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M12 2c.6 3.2-1.4 4.9-3 6.6C7.3 10.4 6 12 6 14.6A6 6 0 0 0 18 15c0-2.2-1-3.6-2-4.8-.3 1.2-1 2-1.9 2.3.5-3.4-.6-7.6-2.1-10.5z" />
  </Svg>
);
export const IconClock = ({ size = 18, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={12} cy={12} r={9} />
    <Path d="M12 7v5l3 2" />
  </Svg>
);
const line = (size: number, color: string, children: React.ReactNode, w = 2) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </Svg>
);
export const IconSun = ({ size = 20, color = '#fff' }: P) => line(size, color, <><Circle cx={12} cy={12} r={4} /><Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
export const IconMail = ({ size = 20, color = '#fff' }: P) => line(size, color, <><Rect x={3} y={5} width={18} height={14} rx={3} /><Path d="M4 7l8 6 8-6" /></>);
export const IconBook = ({ size = 20, color = '#fff' }: P) => line(size, color, <><Path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><Path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></>);
export const IconForm = ({ size = 20, color = '#fff' }: P) => line(size, color, <><Path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><Path d="M14 3v6h6M8 13h8M8 17h5" /></>);
export const IconTicket = ({ size = 20, color = '#fff' }: P) => line(size, color, <><Path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><Path d="M14 6v12" strokeDasharray="2 2" /></>);
export const IconWallet = ({ size = 20, color = '#fff' }: P) => line(size, color, <><Path d="M4 7a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v2" /><Path d="M4 7v11a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-3M4 7a2 2 0 0 0 2 2h13a1 1 0 0 1 1 1v3" /><Path d="M20 13h-4a1.5 1.5 0 0 0 0 3h4z" /></>);
export const IconBuilding =({ size = 20, color = '#fff' }: P) => line(size, color, <><Path d="M3 21h18M5 21V8l7-5 7 5v13" /><Path d="M9 21v-5h6v5M9 11h.01M15 11h.01" /></>);
export const IconChat = ({ size = 20, color = '#fff' }: P) => line(size, color, <Path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />);
export const IconSearch = ({ size = 18, color = '#fff' }: P) => line(size, color, <><Circle cx={11} cy={11} r={7} /><Path d="M20 20l-3.5-3.5" /></>);
export const IconSync = ({ size = 18, color = '#fff' }: P) => line(size, color, <><Path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" /><Path d="M4 3v5h5M4 13a8 8 0 0 0 14.3 4.9L20 16" /><Path d="M20 21v-5h-5" /></>);
export const IconPlay = ({ size = 16, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" /></Svg>
);
export const IconArrow = ({ size = 14, color = '#fff' }: P) => line(size, color, <Path d="M7 17L17 7M9 7h8v8" />, 2.4);
export const IconGear = ({ size = 18, color = '#fff' }: P) => line(size, color, <><Circle cx={12} cy={12} r={3} /><Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>, 1.8);
