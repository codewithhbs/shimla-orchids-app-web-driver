// One place that turns any "open this" request (push tap, notification row, deep link, universal link)
// into an app route. If the user is not fully signed in yet, the path is parked and opened right after
// the entry flow lands on the tabs (see (tabs)/_layout.js), so links never skip login/onboarding.
import { router } from 'expo-router';
import { create } from 'zustand';
import { nextRoute } from './flow';

export const usePendingLink = create(() => ({ path: null }));
export const takePendingLink = () => { const { path } = usePendingLink.getState(); usePendingLink.setState({ path: null }); return path; };

// Website URLs (frontend-web) → app routes, so shared links open the same thing in the app
const WEB = [
  [/^products\/([^/?#]+)/, (m) => `/product/${m[1]}`],
  [/^p\/([^/?#]+)/, (m) => `/page/${m[1]}`],
  [/^orders\/([a-f\d]{24})/i, (m) => `/order/${m[1]}`],
  [/^account\/notifications/, () => '/notifications'],
  [/^account\/support/, () => '/support'],
  [/^account\/addresses/, () => '/profile/addresses'],
  [/^account\/?$/, () => '/profile'],
  [/^(blog|contact|faqs|delivery-partner)\b/, () => '/'],
];

export function toAppPath(raw = '') {
  let p = String(raw).replace(/^[a-z][\w+.-]*:\/\/[^/]*/i, '').replace(/^\/+/, ''); // drop scheme://host
  if (/^--\//.test(p)) p = p.slice(3); // expo dev-client prefix
  for (const [re, fn] of WEB) { const m = p.match(re); if (m) return fn(m); }
  return `/${p}`;
}

export const isReady = () => nextRoute() === '/(tabs)';

// Path for a push/notification payload: explicit link wins, else derived from type/order
export function linkFor(d = {}) {
  if (d.link) return d.link;
  const id = d.orderId || d.order;
  if (id && d.type === 'refund') return `/order/refund/${id}`;
  if (id) return `/order/${id}`;
  return '/notifications';
}

export function openLink(path) {
  if (!path) return;
  const to = path.startsWith('/') ? path : toAppPath(path);
  if (!isReady()) { usePendingLink.setState({ path: to }); return; }
  router.push(to);
}
