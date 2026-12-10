// Design tokens: white background, light fresh-green primary (Zepto / Blinkit style).
// `soft` is the fill for inputs/chips on white, `mint` is the pale green wash used on highlights.
import { Platform } from 'react-native';

export const colors = {
  bg: '#FFFFFF',
  soft: '#F5F5F4',
  card: '#FFFFFF',
  primary: '#16A34A',
  primaryDark: '#15803D',
  primarySoft: '#DCFCE7',
  mint: '#F0FDF4',
  accent: '#FBBF24',
  accentSoft: '#FFFBEB',
  red: '#E53935',
  redSoft: '#FDECEA',
  text: '#1C1917',
  muted: '#78716C',
  faint: '#A8A29E',
  border: '#E7E5E4',
  line: '#F5F5F4',
  white: '#FFFFFF',
  overlay: 'rgba(15,30,18,0.45)',
  blue: '#2563EB',
  orange: '#F97316',
  orangeSoft: '#FFEDD5',
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 };
export const space = (n) => n * 4;

export const font = {
  // System fonts keep the bundle small and render crisply on both platforms
  h1: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  h2: { fontSize: 20, fontWeight: '800', color: colors.text },
  h3: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  small: { fontSize: 12, color: colors.muted },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
};

// iOS uses real shadows; Android only supports elevation (shadow* props are ignored there).
export const shadow = (level = 1) => Platform.select({
  ios: { shadowColor: '#0F172A', shadowOpacity: 0.05 + level * 0.025, shadowRadius: 6 + level * 4, shadowOffset: { width: 0, height: 2 + level } },
  android: { elevation: level * 2 },
  default: {},
});