// Hand-off to turn-by-turn navigation and phone calls.
import { Linking, Platform } from 'react-native';
import { toast } from '../components/Toast';

export async function navigateTo({ lat, lng }, label = '') {
  const urls = Platform.select({
    android: [`google.navigation:q=${lat},${lng}&mode=l`, `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=two-wheeler`],
    ios: [`comgooglemaps://?daddr=${lat},${lng}&directionsmode=driving`, `maps://?daddr=${lat},${lng}&q=${encodeURIComponent(label)}`],
  });
  for (const u of urls) {
    try { if (await Linking.canOpenURL(u)) return await Linking.openURL(u); } catch { /* try next */ }
  }
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`).catch(() => toast('No maps app found', 'error'));
}

export const call = (mobile) => {
  if (!mobile) return toast('Number not available', 'error');
  Linking.openURL(`tel:${mobile}`).catch(() => toast('Cannot place call', 'error'));
};
