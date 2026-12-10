// App entry. Firebase's background handler must be registered before the router mounts, so this
// file runs first and then hands over to expo-router.
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';

// Data-only messages received while the app is killed/backgrounded. Notification payloads are shown
// by the OS automatically, so nothing to do here except keep the handler registered (required on Android).
setBackgroundMessageHandler(getMessaging(), async () => {});

import 'expo-router/entry';
