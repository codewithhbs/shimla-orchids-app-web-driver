// Push / notification tap → rider screen. Parks the target until the rider is signed in.
import { router } from 'expo-router';
import { create } from 'zustand';
import { useAuth } from '../store/auth';

export const usePendingLink = create(() => ({ path: null }));
export const takePendingLink = () => { const { path } = usePendingLink.getState(); usePendingLink.setState({ path: null }); return path; };

export function linkFor(d = {}) {
  if (d.link) return d.link;
  // New assignment: home shows the full-screen incoming card from server state
  if (['delivery_assigned', 'delivery_cancelled', 'delivery_removed'].includes(d.type)) return '/';
  return '/notifications';
}

export function openLink(path) {
  if (!path) return;
  if (useAuth.getState().status !== 'authed') { usePendingLink.setState({ path }); return; }
  if (path === '/') router.navigate('/');
  else router.push(path);
}

// [lng, lat] GeoJSON → { lat, lng }
export const pt = (loc) => (loc?.coordinates ? { lat: loc.coordinates[1], lng: loc.coordinates[0] } : null);
