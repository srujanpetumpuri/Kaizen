"use client";
import { clearCache } from "@/lib/cache";
import "./settings.css";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellRing,
  Clock,
  Palette,
  User,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { isSoundOn, playSound, setSoundOn } from "@/lib/sound";
import {
  askNotifyPermission,
  isNotifyOn,
  notifyPermission,
  setNotifyOn,
} from "@/lib/notify";
import { saveSettings, useSettings } from "@/hooks/useSettings";
import { useReminders } from "@/hooks/useReminders";
import { REVIEW_EVENT } from "./ReviewHost";
import { isHHMM, orderOk, type Reminders, type ReviewKind } from "@/lib/reminders";
import {
  MAX_MINUTES,
  MIN_MINUTES,
  isMinutes,
  type TimerSettings,
} from "@/lib/settings";

type TabId = "timer" | "reminders" | "sound" | "notifications" | "appearance" | "account";

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "timer", label: "Timer", icon: Clock },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "sound", label: "Sound", icon: Volume2 },
  { id: "notifications", label: "Notifications", icon: BellRing },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "account", label: "Account", icon: User },
];

const ICON = {
  size: 18,
  strokeWidth: 3,
  strokeLinecap: "square",
  strokeLinejoin: "miter",
} as const;

const FIELDS: { key: keyof TimerSettings; label: string }[] = [
  { key: "focus", label: "Pomodoro" },
  { key: "shortBreak", label: "Short break" },
  { key: "longBreak", label: "Long break" },
];

function MinutesField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: number;
  onSave: (minutes: number) => void;
}) {
  // what is being typed; null = show the saved value
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="st-field">
      <span className="st-label">{label}</span>
      <span className="st-box">
        <input
          className="pl-num"
          type="number"
          inputMode="numeric"
          min={MIN_MINUTES}
          max={MAX_MINUTES}
          value={draft ?? value}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = Number(e.target.value);
            if (isMinutes(n)) onSave(n);
          }}
          onBlur={() => setDraft(null)}
        />
        <span className="st-hint">minutes</span>
      </span>
    </label>
  );
}

function TimerTab() {
  const settings = useSettings();
  return (
    <>
      <div className="st-grid">
        {FIELDS.map((f) => (
          <MinutesField
            key={f.key}
            label={f.label}
            value={settings[f.key]}
            onSave={(n) => saveSettings({ [f.key]: n })}
          />
        ))}
      </div>
      <p className="st-hint">
        {MIN_MINUTES}–{MAX_MINUTES} minutes. The long break comes after every
        4th pomodoro. Changes apply from the next session and are saved on this
        browser.
      </p>
    </>
  );
}

const REMINDER_ROWS: {
  kind: ReviewKind;
  label: string;
  on: "eveningOn" | "morningOn";
  time: "eveningTime" | "morningTime";
  blurb: string;
}[] = [
  {
    kind: "morning",
    label: "Morning brief",
    on: "morningOn",
    time: "morningTime",
    blurb: "Yesterday's results, what was left over, and today's plan.",
  },
  {
    kind: "evening",
    label: "Evening review",
    on: "eveningOn",
    time: "eveningTime",
    blurb: "How today went, what to do with unfinished tasks, a reflection, things to remember and tomorrow's tasks.",
  },
];

function RemindersTab({ onPreview }: { onPreview: () => void }) {
  const { data } = authClient.useSession();
  const { reminders, ready, save } = useReminders(data?.user?.id ?? null);
  const [error, setError] = useState<string | null>(null);

  if (!data?.user)
    return <p className="st-hint">Sign in to get the evening review and the morning brief.</p>;

  async function change(patch: Partial<Reminders>) {
    const next = { ...reminders, ...patch };
    if (!orderOk(next)) return setError("The morning brief must be earlier than the evening review.");
    setError(null);
    if (!(await save(patch))) setError("Couldn't save. Try again.");
  }

  return (
    <>
      {REMINDER_ROWS.map((row) => (
        <div key={row.kind} className="st-reminder">
          <div className="st-reminder-top">
            <label className="st-field">
              <span className="st-label">{row.label}</span>
              <input
                type="checkbox"
                checked={reminders[row.on]}
                disabled={!ready}
                onChange={(e) => change({ [row.on]: e.target.checked })}
              />
            </label>
            <input
              className="pl-date"
              type="time"
              value={reminders[row.time]}
              disabled={!ready || !reminders[row.on]}
              aria-label={`${row.label} time`}
              onChange={(e) => isHHMM(e.target.value) && change({ [row.time]: e.target.value })}
            />
            <button
              type="button"
              className="nt-btn pl-small"
              onClick={() => {
                onPreview();
                window.dispatchEvent(new CustomEvent(REVIEW_EVENT, { detail: row.kind }));
              }}
            >
              Preview
            </button>
          </div>
          <p className="st-hint">{row.blurb}</p>
        </div>
      ))}
      {error && <p className="nb-error" role="alert">{error}</p>}
      <p className="st-hint">
        Each one appears once a day, while Kaizen is open. If it was closed at that time, it shows the
        next time you open it. Saved on your account.
      </p>
    </>
  );
}

function SoundTab() {
  const [on, setOn] = useState(isSoundOn);
  return (
    <>
      <label className="st-field">
        <span className="st-label">Sound effects</span>
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setOn(e.target.checked);
            setSoundOn(e.target.checked);
            if (e.target.checked) playSound("start");
          }}
        />
      </label>
      <p className="st-hint">
        Plays a sound when you press start or reset and when a session ends.
        Saved on this browser.
      </p>
    </>
  );
}

function NotificationsTab() {
  const [on, setOn] = useState(isNotifyOn);
  const [perm, setPerm] = useState(notifyPermission);
  return (
    <>
      <label className="st-field">
        <span className="st-label">Notify when a session ends</span>
        <input
          type="checkbox"
          checked={on}
          disabled={perm === "unsupported"}
          onChange={async (e) => {
            setOn(e.target.checked);
            setNotifyOn(e.target.checked);
            if (e.target.checked) setPerm(await askNotifyPermission());
          }}
        />
      </label>
      <p className="st-hint">
        {perm === "unsupported"
          ? "This browser doesn't support notifications."
          : perm === "denied"
            ? "Notifications are blocked for this site. Allow them in your browser's site settings, then reload."
            : perm === "default" && on
              ? "Your browser will ask for permission the first time you start a timer."
              : "Shows a browser notification when a focus session or break ends, even if you're in another tab or window. Kaizen has to stay open in a tab. Saved on this browser."}
      </p>
    </>
  );
}

function AccountTab() {
  const { data, isPending } = authClient.useSession();
  const pathname = usePathname();
  if (isPending) return <p className="st-hint">Loading…</p>;

  const user = data?.user;
  if (!user)
    return (
      <div className="st-account">
        <p className="st-hint">
          Sign in to save sessions, tasks and stats. The timer works without it.
        </p>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() =>
            authClient.signIn.social({
              provider: "google",
              callbackURL: pathname || "/",
            })
          }
        >
          Sign in with Google
        </button>
      </div>
    );

  return (
    <div className="st-account">
      <div>
        <div className="st-label">{user.name}</div>
        <div className="st-hint">{user.email}</div>
      </div>
      <button
        type="button"
        className="nt-btn pl-small"
        onClick={() => {
          clearCache();
          void authClient.signOut();
        }}
      >
        Sign out
      </button>
    </div>
  );
}

/** Native <dialog>: Esc, focus trapping and the backdrop come for free. */
export function SettingsModal({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<TabId>("timer");

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      className="st-dialog"
      aria-labelledby="st-title"
      onClose={onClose}
      // a click on the dialog element itself is a click on the backdrop
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="st-inner">
        <div className="st-head">
          <h2 id="st-title" className="pl-heading">
            Settings
          </h2>
          <button
            type="button"
            className="nt-btn st-icon"
            onClick={close}
            aria-label="Close settings"
          >
            <X {...ICON} />
          </button>
        </div>

        <div className="st-body">
          <nav className="st-tabs" aria-label="Settings sections">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="st-tab"
                aria-current={tab === id ? "true" : undefined}
                onClick={() => setTab(id)}
              >
                <Icon {...ICON} aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>

          <section className="st-content">
            {tab === "timer" && <TimerTab />}
            {tab === "reminders" && <RemindersTab onPreview={close} />}
            {tab === "sound" && <SoundTab />}
            {tab === "notifications" && <NotificationsTab />}
            {tab === "appearance" && (
              <div className="st-empty">
                Appearance options are coming soon.
              </div>
            )}
            {tab === "account" && <AccountTab />}
          </section>
        </div>
      </div>
    </dialog>
  );
}
