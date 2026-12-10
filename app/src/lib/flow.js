// Decides the next entry screen: onboarding → location permission → select location → (login | guest), onboarding removed → profile.
// Also: guest browsing helpers. `requireAuth(next)` sends a guest to login and remembers where to go
// afterwards; `finishAuth()` is called after OTP / profile setup and resumes that destination.
import { router } from 'expo-router';
import { usePrefs } from '../store/prefs';
import { useLocation } from '../store/location';
import { useAuth } from '../store/auth';
import { toast } from '../components/Toast';

let pendingNext = null;
export const setNext = (p) => { pendingNext = p; };
export const takeNext = () => { const n = pendingNext; pendingNext = null; return n; };

export function nextRoute() {
  const p = usePrefs.getState();
  const { status, user } = useAuth.getState();
  // Onboarding slides are disabled: new users go straight to location → login/guest
  if (!p.locationAsked) return '/location-permission';
  if (!useLocation.getState().place) return '/select-location';
  if (status !== 'authed') return p.guest ? '/(tabs)' : '/login';
  if (!user?.name) return '/profile-setup';
  return '/(tabs)';
}

// true when signed in; otherwise opens login and returns false
export function requireAuth(next, message = 'Please login to continue') {
  if (useAuth.getState().status === 'authed') return true;
  setNext(next || null);
  if (message) toast(message, 'info');
  router.push('/login');
  return false;
}

// After a successful login / profile setup: land on tabs, then open the screen the guest was heading to
export function finishAuth() {
  const next = takeNext();
  const r = nextRoute();
  if (r !== '/(tabs)') { router.replace(r); return; }
  try { router.dismissAll(); } catch { /* nothing to dismiss */ }
  router.replace('/(tabs)');
  if (next) setTimeout(() => router.navigate(next), 300);
}