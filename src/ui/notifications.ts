// Local notification for the end of a rest. One fixed identifier, so there is never more than
// one rest notification pending: scheduling replaces the previous one and cancelling clears it.
// Every call is best effort: if notifications are unavailable or denied, the in-app timer is
// still the source of truth, so errors are swallowed here.
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';

import { t } from './strings';

const REST_NOTIFICATION_ID = 'rest-timer';
const REST_CHANNEL_ID = 'rest';

let handlerSet = false;
let channelReady = false;
// Calls run one after another so a cancel can never overtake an earlier schedule.
let queue: Promise<unknown> = Promise.resolve();
// Bumped by every schedule/cancel; a schedule that is no longer the latest call gives up.
let generation = 0;

function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * While the app is in the foreground the screen itself shows the end of the rest (and
 * vibrates), so the notification is not presented on top of it.
 */
export function configureNotifications(): void {
  if (handlerSet) return;
  handlerSet = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: false,
        shouldShowList: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Not available on this platform: the in-app timer is enough.
  }
}

/**
 * True if rest notifications may be shown. Asks the system only while the permission was never
 * asked (the first time a rest timer starts); after a denial it does not ask again.
 */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (current.ios?.status === IosAuthorizationStatus.PROVISIONAL) return true;
  if (current.status !== 'undetermined') return false;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return asked.granted;
}

async function ensureChannel(): Promise<void> {
  if (channelReady || process.env.EXPO_OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
    name: t('workout.notificationChannel'),
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 300, 200, 300],
    enableVibrate: true,
  });
  channelReady = true;
}

async function cancelNow(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REST_NOTIFICATION_ID);
  await Notifications.dismissNotificationAsync(REST_NOTIFICATION_ID);
}

/**
 * Schedules the "Descanso terminado" notification at `endsAt`, replacing any previous one.
 * The first call asks for the permission.
 */
export function scheduleRestNotification(endsAt: string): Promise<void> {
  const mine = ++generation;
  return serial(async () => {
    try {
      await cancelNow();
      const when = Date.parse(endsAt);
      if (!(when > Date.now())) return;
      if (mine !== generation) return; // A newer schedule or a cancel came in meanwhile.
      await ensureChannel();
      if (!(await ensurePermission())) return;
      if (mine !== generation) return; // Re-check after the permission prompt.
      await Notifications.scheduleNotificationAsync({
        identifier: REST_NOTIFICATION_ID,
        content: {
          title: t('workout.notificationTitle'),
          body: t('workout.notificationBody'),
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: when,
          channelId: REST_CHANNEL_ID,
        },
      });
    } catch {
      // Best effort (see the file comment).
    }
  });
}

/** Cancels the pending rest notification, if any (and removes it if already shown). */
export function cancelRestNotification(): Promise<void> {
  ++generation;
  return serial(async () => {
    try {
      await cancelNow();
    } catch {
      // Best effort.
    }
  });
}
