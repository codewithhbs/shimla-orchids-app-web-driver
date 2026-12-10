// Thin wrapper so haptics never throw and stay consistent across the app.
// iOS uses the Taptic Engine; on Android expo-haptics maps these to vibration effects, which can feel
// heavier, so "selection" is used for frequent taps (steppers, chips) and impacts only for key actions.
import * as Haptics from 'expo-haptics';

const safe = (fn) => () => { fn().catch(() => {}); };
export const haptic = {
  tap: safe(() => Haptics.selectionAsync()),
  light: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warn: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
