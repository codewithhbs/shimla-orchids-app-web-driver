// Entry. Runs before the router: FCM background handler + location task must be registered at the top
// level so they also work headless (app killed).
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { DriverAlert } from './modules/driver-alert';
import './src/lib/tracking'; // defines the background location task

// New delivery while the app is in background/killed (Android data-only message): ring loudly,
// show the full-screen alert and pop the app open. The incoming screen loads the order from the server.
setBackgroundMessageHandler(getMessaging(), async (msg) => {
  const d = msg?.data || {};
  if (d.alert === '1') DriverAlert.ring(d.title || 'New delivery', d.body || 'Tap to accept');
});

import 'expo-router/entry';
