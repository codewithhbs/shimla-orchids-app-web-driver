// Design tokens. Same keys as before (every screen reads `colors`, `radius`, `font`, `shadow`),
// plus a few new ones for the redesign: ink, warn*, purple*, bgApp.
import { Platform } from 'react-native';

export const colors = {
  bg: '#FFFFFF',
  bgApp: '#F5F8F5',          // app background behind cards
  soft: '#F2F7F3',
  card: '#FFFFFF',
  primary: '#1B8A3A',
  primaryDark: '#0F5C26',
  primarySoft: '#E8F6EC',
  accent: '#FFD23F',
  accentSoft: '#FFF6D6',
  red: '#E53935',
  redSoft: '#FDECEA',
  warn: '#B7791F',
  warnSoft: '#FFF4D9',
  purple: '#7B4FD6',
  purpleSoft: '#F0EAFB',
  text: '#142018',
  ink: '#0B1F12',
  muted: '#667085',
  faint: '#A3ABA5',
  border: '#E4EAE5',
  line: '#EDF1EE',
  white: '#FFFFFF',
  overlay: 'rgba(8,30,15,0.45)',
  blue: '#1E6FD9',
  blueSoft: '#E6F0FC',
  heroA: '#0A3818',
  heroB: '#0F5C26',
  heroC: '#1B8A3A',
  glass: 'rgba(255,255,255,0.16)',
  deep: '#0F4A24',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const space = (n) => n * 4;

export const font = {
  h1: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  h2: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  h3: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  body: { fontSize: 14, color: colors.text },
  small: { fontSize: 12.5, color: colors.muted },
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
};

export const shadow = (level = 1) => Platform.select({
  ios: { shadowColor: '#0A3818', shadowOpacity: 0.05 + level * 0.02, shadowRadius: 4 + level * 3, shadowOffset: { width: 0, height: 1 + level } },
  android: { elevation: level },
  default: {},
});