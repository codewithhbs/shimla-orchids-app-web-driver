// Screen scaffolding: safe areas, header and a sticky footer that sits above the home indicator.
import { memo } from 'react';
import { StyleSheet, Text, View, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { colors, font, shadow } from '../theme';
import { IconButton } from './ui';

export function Screen({ children, style, edges = ['top'], bg = colors.bg, statusBar = 'dark' }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ flex: 1, backgroundColor: bg, paddingTop: edges.includes('top') ? insets.top : 0, paddingBottom: edges.includes('bottom') ? insets.bottom : 0 }, style]}>
      {/* Android draws edge-to-edge (app.json edgeToEdgeEnabled), so the status bar is transparent and
          only the icon style matters on both platforms. */}
      <StatusBar style={statusBar} />
      {children}
    </View>
  );
}

export const Header = memo(({ title, right, back = true, onBack, light, style, subtitle }) => (
  <View style={[styles.header, style]}>
    {back ? <IconButton name={Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back'} label="Back" onPress={onBack || (() => (router.canGoBack() ? router.back() : router.replace('/')))} color={light ? '#fff' : colors.text} bg={light ? 'rgba(255,255,255,0.18)' : colors.card} /> : <View style={{ width: 42 }} />}
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text numberOfLines={1} style={[font.h3, light && { color: '#fff' }]}>{title}</Text>
      {subtitle ? <Text numberOfLines={1} style={[font.small, light && { color: '#E7F0E4' }]}>{subtitle}</Text> : null}
    </View>
    <View style={{ minWidth: 42, alignItems: 'flex-end' }}>{right}</View>
  </View>
));

// Sticky bottom action area. Adds the home-indicator inset on iOS / gesture-nav inset on Android.
export function Footer({ children, style }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  footer: { backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 12, borderTopLeftRadius: 22, borderTopRightRadius: 22, ...shadow(4) },
});
