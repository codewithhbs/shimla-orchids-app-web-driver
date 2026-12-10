// Navigation map: the rider's own marker glides + rotates with GPS heading, store and customer pins,
// and the road route to the current target. Two camera modes: "follow" (heading-up, tilted, close like
// a nav app) and "overview" (fits rider + target). Panning pauses follow and shows a re-center button.
import { memo, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useGlide } from '../hooks/useGlide';
import { decodePolyline } from '../lib/format';
import { haptic } from '../lib/haptics';
import { colors, shadow } from '../theme';

function useSettled(ms = 700) {
  const [t, setT] = useState(true);
  useEffect(() => { const x = setTimeout(() => setT(false), ms); return () => clearTimeout(x); }, [ms]);
  return t;
}

const Me = memo(({ pos }) => {
  const p = useGlide(pos, 1400);
  const tracking = useSettled();
  if (!p) return null;
  return (
    <Marker coordinate={{ latitude: p.lat, longitude: p.lng }} anchor={{ x: 0.5, y: 0.5 }} flat rotation={p.rot} tracksViewChanges={tracking} zIndex={20}>
      <View style={styles.me}><MaterialCommunityIcons name="navigation" size={22} color="#fff" /></View>
    </Marker>
  );
});

const Pin = memo(({ at, icon, color }) => {
  const tracking = useSettled();
  return (
    <Marker coordinate={{ latitude: at.lat, longitude: at.lng }} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={tracking}>
      <View style={[styles.pin, { backgroundColor: color }]}><Ionicons name={icon} size={16} color="#fff" /></View>
      <View style={[styles.tail, { borderTopColor: color }]} />
    </Marker>
  );
});

export const NavMap = memo(({ me, store, drop, target, polyline, bottomInset = 300, topInset = 80 }) => {
  const ref = useRef(null);
  const [mode, setMode] = useState('overview'); // overview | follow | free
  const coords = polyline ? decodePolyline(polyline) : [];

  useEffect(() => {
    if (!ref.current || mode === 'free') return;
    if (mode === 'follow' && me) {
      ref.current.animateCamera({ center: { latitude: me.lat, longitude: me.lng }, heading: me.heading ?? 0, pitch: 45, zoom: 17.5 }, { duration: 900 });
    } else if (mode === 'overview') {
      const pts = [me, target].filter(Boolean).map((p) => ({ latitude: p.lat, longitude: p.lng }));
      if (pts.length > 1) ref.current.fitToCoordinates(pts, { edgePadding: { top: topInset + 40, bottom: bottomInset + 30, left: 60, right: 60 }, animated: true });
      else if (pts.length) ref.current.animateCamera({ center: pts[0], zoom: 15, heading: 0, pitch: 0 }, { duration: 600 });
    }
  }, [mode, me?.lat, me?.lng, me?.heading, target?.lat, target?.lng, bottomInset]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = me || target || { lat: 28.7041, lng: 77.1025 };
  const pick = (m) => { haptic.tap(); setMode(m); };
  return (
    <View style={StyleSheet.absoluteFill}>
      <MapView ref={ref} style={StyleSheet.absoluteFill} provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={{ latitude: start.lat, longitude: start.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
        onPanDrag={() => mode !== 'free' && setMode('free')}
        showsCompass={false} toolbarEnabled={false} showsTraffic={mode === 'follow'} showsBuildings mapPadding={{ top: topInset, bottom: bottomInset, left: 0, right: 0 }}>
        {coords.length > 1 && <Polyline coordinates={coords} strokeColor={colors.blue} strokeWidth={6} lineCap="round" lineJoin="round" />}
        {store && <Pin at={store} icon="storefront" color="#3A3A3C" />}
        {drop && <Pin at={drop} icon="home" color={colors.red} />}
        <Me pos={me} />
      </MapView>
      <View style={[styles.fabs, { bottom: bottomInset + 14 }]}>
        <Pressable style={[styles.fab, mode === 'follow' && styles.fabOn]} onPress={() => pick(mode === 'follow' ? 'overview' : 'follow')} accessibilityLabel={mode === 'follow' ? 'Show overview' : 'Follow me'}>
          <MaterialCommunityIcons name={mode === 'follow' ? 'map-outline' : 'navigation-variant'} size={22} color={mode === 'follow' ? '#fff' : colors.primary} />
        </Pressable>
        {mode === 'free' && (
          <Pressable style={styles.fab} onPress={() => pick('overview')} accessibilityLabel="Re-center">
            <Ionicons name="locate" size={22} color={colors.primary} />
          </Pressable>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  me: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blue, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow(2) },
  pin: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  tail: { alignSelf: 'center', width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -2 },
  fabs: { position: 'absolute', right: 14, gap: 10 },
  fab: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow(2) },
  fabOn: { backgroundColor: colors.primary },
});
