import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { formatTime } from './dateUtils';
import type { CourseEvent } from '../types';

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const status = await LocalNotifications.requestPermissions();
    return status.display === 'granted';
  } catch {
    return false;
  }
}

export async function scheduleCourseNotifications(events: CourseEvent[], enabled: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
    if (!enabled) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const now = Date.now();
    const upcoming = events
      .filter((ev) => ev.start.getTime() - 10 * 60 * 1000 > now)
      .slice(0, 30);

    if (upcoming.length === 0) return;

    await LocalNotifications.schedule({
      notifications: upcoming.map((ev, idx) => {
        const room = ev.rooms[0]?.name ?? 'Salle ADE';
        return {
          id: 1000 + idx,
          title: `Dans 10 min · ${ev.subjectTitle}`,
          body: `${room} (${formatTime(ev.start)} – ${formatTime(ev.end)})`,
          schedule: { at: new Date(ev.start.getTime() - 10 * 60 * 1000) },
          smallIcon: 'ic_stat_icon_config_sample',
        };
      }),
    });

    // Notify immediately if any course room changed
    const changed = events.filter((ev) => ev.recentlyChanged && ev.end.getTime() > now);
    if (changed.length > 0) {
      await LocalNotifications.schedule({
        notifications: changed.slice(0, 5).map((ev, idx) => ({
          id: 2000 + idx,
          title: `Changement de salle · ${ev.subjectTitle}`,
          body: ev.changeNote ?? `Nouvelle salle : ${ev.rooms[0]?.name ?? 'ADE'}`,
          schedule: { at: new Date(Date.now() + 1000) },
        })),
      });
    }
  } catch {
    // ignore notification errors
  }
}
