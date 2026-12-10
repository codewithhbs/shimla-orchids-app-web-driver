// Location helpers shared by onboarding, Select Location and Add Address.
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { get, post } from '../api/client';
import { deviceId } from './storage';

export async function askPermission() {
  const res = await Location.requestForegroundPermissionsAsync();
  // iOS 14+ / Android 12+ let the user grant only approximate location
  const precise = Platform.OS === 'ios' ? res.ios?.accuracy === 'full' : res.android?.accuracy === 'fine';
  return { granted: res.granted, canAskAgain: res.canAskAgain, precise: res.granted ? precise : null };
}

export async function currentPosition() {
  // Last known position is instant; fall back to a fresh balanced-accuracy fix (faster than High)
  const last = await Location.getLastKnownPositionAsync({ maxAge: 120000, requiredAccuracy: 200 }).catch(() => null);
  const pos = last || await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

// Reverse geocode + serviceability in one backend call
export const locate = (lat, lng) => get('/maps/locate', { lat, lng }).then((r) => r.data);

export function sendConsent(status, source, extra = {}) {
  post('/location-consent', {
    deviceId: deviceId(), status, source, platform: Platform.OS,
    appVersion: Constants.expoConfig?.version, osVersion: String(Platform.Version), deviceModel: Device.modelName?.slice(0, 60),
    ...extra,
  }).catch(() => {});
}

// Places autocomplete billing session (one token per search → select flow)
export const newSessionToken = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
