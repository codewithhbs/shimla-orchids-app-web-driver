// One place for safe-area + keyboard state, so every screen spaces itself the same way.
// - bottom: real inset (Android 3-button / gesture bar, iOS home indicator) with a small Android floor
//   because some OEMs report 0 while still drawing a nav bar.
// - keyboard: true while the soft keyboard is open. The keyboard already covers the nav bar, so footers
//   drop the inset padding then (that was the extra gap above the keyboard).
import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useKeyboardVisible() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}

export function useInsets() {
  const i = useSafeAreaInsets();
  return {
    top: i.top,
    left: i.left,
    right: i.right,
    bottom: Math.max(i.bottom, Platform.OS === 'android' ? 10 : 0),
  };
}