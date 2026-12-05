"use client";
import "./settings.css";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Clock,
  Palette,
  User,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { isSoundOn, playSound, setSoundOn } from "@/lib/sound";
import { saveSettings, useSettings } from "@/hooks/useSettings";
import {
  MAX_MINUTES,
  MIN_MINUTES,
  isMinutes,
  type TimerSettings,
} from "@/lib/settings";

type TabId = "timer" | "sound" | "appearance" | "account";

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "timer", label: "Timer", icon: Clock },
  { id: "sound", label: "Sound", icon: Volume2 },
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
        onClick={() => authClient.signOut()}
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
            {tab === "sound" && <SoundTab />}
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
