// Map with a fixed centre pin: the user drags the map, we read the centre when it settles.
// Provider: Google Maps on Android (needs the Android Maps key), Apple Maps on iOS (no key, no extra pods).
import { forwardRef, memo, useEffect, useRef } from 'react';
import { StyleSheet, View, Platform } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

const DELTA = { latitudeDelta: 0.008, longitudeDelta: 0.008 };

export const MapPicker = memo(forwardRef(({ lat, lng, onChange, style }, ref) => {
  const lift = useSharedValue(0);
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }));
  const local = useRef(null);
  const map = ref || local;
  const first = useRef(true);
  const reported = useRef(null); // last centre we reported, so we don't animate back to it

  // Move the camera when the parent picks a place from search / current location
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const r = reported.current;
    if (r && Math.abs(r.lat - lat) < 1e-6 && Math.abs(r.lng - lng) < 1e-6) return;
    if (Number.isFinite(lat) && Number.isFinite(lng)) map.current?.animateToRegion({ latitude: lat, longitude: lng, ...DELTA }, 400);
  }, [lat, lng, map]);

  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={{ latitude: lat || 28.7041, longitude: lng || 77.1025, ...DELTA }}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onPanDrag={() => { lift.value = withSpring(10); }}
        onRegionChangeComplete={(r, details) => {
          lift.value = withSpring(0);
          // iOS reports isGesture; ignore programmatic moves so we don't re-geocode our own animation
          if (Platform.OS === 'ios' && details && details.isGesture === false) return;
          const last = reported.current;
          if (last && Math.abs(last.lat - r.latitude) < 1e-6 && Math.abs(last.lng - r.longitude) < 1e-6) return;
          reported.current = { lat: r.latitude, lng: r.longitude };
          onChange?.(r.latitude, r.longitude);
        }}
      />
      <View pointerEvents="none" style={styles.pinWrap}>
        <Animated.View style={[{ alignItems: 'center' }, pin]}>
          <Ionicons name="location-sharp" size={44} color={colors.primary} />
        </Animated.View>
        <View style={styles.shadow} />
      </View>
    </View>
  );
}));

const styles = StyleSheet.create({
  pinWrap: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 44 },
  shadow: { width: 14, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.25)', marginTop: -4 },
});
