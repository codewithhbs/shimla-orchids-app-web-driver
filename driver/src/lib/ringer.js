// In-app ring for a new delivery while the app is open: looping 25 s chime + repeating vibration,
// plays even in silent mode. The native insistent notification (killed/background case) is cancelled
// here too so the two never overlap.
import { Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { DriverAlert } from '../../modules/driver-alert';

let player = null;

export async function startRinging() {
  DriverAlert.stop();
  if (player) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix', shouldPlayInBackground: false });
    player = createAudioPlayer(require('../../assets/sounds/delivery_alert.wav'));
    player.loop = true;
    player.volume = 1;
    player.play();
  } catch { player = null; }
  Vibration.vibrate([0, 900, 600, 900, 600], true);
}

export function stopRinging() {
  Vibration.cancel();
  DriverAlert.stop();
  const p = player;
  player = null;
  try { p?.pause(); p?.remove(); } catch { /* already released */ }
}
