// Every incoming URL (custom scheme shimlaorchids://… or https universal/app links) passes through here
// before expo-router resolves it. Website paths are mapped to app routes; until the user is signed in,
// the target is parked and the entry flow (splash) runs first.
import { toAppPath, isReady, usePendingLink } from '../lib/links';

export function redirectSystemPath({ path, initial }) {
  try {
    const to = toAppPath(path);
    if (to === '/' || to === '') return '/';
    if (initial || !isReady()) { usePendingLink.setState({ path: to }); return '/'; }
    return to;
  } catch {
    return '/';
  }
}
