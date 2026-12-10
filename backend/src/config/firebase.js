import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

export function messaging() {
  if (!getApps().length) initializeApp({ credential: applicationDefault() });
  return getMessaging();
}
