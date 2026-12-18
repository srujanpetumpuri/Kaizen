// Browser notification for when a timer session ends (the Web Notifications API).
// It only works while Kaizen is open in a tab (the countdown runs in the page), and the
// browser has to grant permission first, which has to be asked for from a click.
export type NotifyKind = "focus" | "break";

const KEY = "kaizen:notify";

export const notifySupported = () =>
  typeof window !== "undefined" && "Notification" in window;

/** "default" = not asked yet, "denied" = blocked in the browser, "unsupported" = no API. */
export function notifyPermission(): NotificationPermission | "unsupported" {
  return notifySupported() ? Notification.permission : "unsupported";
}

/** The user's own on/off choice (on unless switched off); permission is separate. */
export function isNotifyOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setNotifyOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // storage blocked: the choice only lasts until reload
  }
}

/** Asks the browser for permission. Call it from a click; does nothing once answered. */
export async function askNotifyPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (!notifySupported()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

const TEXT: Record<NotifyKind, { title: string; body: string }> = {
  focus: {
    title: "Focus session complete",
    body: "Nice work. Time for a break.",
  },
  break: {
    title: "Break is over",
    body: "Ready for the next focus session?",
  },
};

/** Shows "session done", if the user switched it on and the browser allows it. */
export function notifyDone(kind: NotifyKind) {
  if (!notifySupported() || Notification.permission !== "granted") return;
  if (!isNotifyOn()) return;
  try {
    const n = new Notification(TEXT[kind].title, {
      body: TEXT[kind].body,
      icon: "/logo.png",
      tag: "kaizen-timer", // a newer one replaces an older one instead of stacking
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // some mobile browsers only allow notifications through a service worker: stay silent
  }
}
