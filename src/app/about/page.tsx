import type { Metadata } from "next";
import "@/components/about.css";

export const metadata: Metadata = {
  title: "About · Kaizen",
  description: "What Kaizen is and how its timer, planner and stats fit together.",
};

const FEATURES = [
  {
    title: "Timer",
    text: "A pomodoro timer with a short break after each focus session and a long break after every 4th. Durations are yours to set. The countdown also shows in the tab title, and a sound and a browser notification tell you when a session ends.",
  },
  {
    title: "Tasks",
    text: "Plan by day, week or month. Click a day in the month view to open it. The Timetable view holds activities that repeat every week, and Notes keeps a note for each day plus a list of things to remember.",
  },
  {
    title: "Goals",
    text: "Set goals for the week and the month and tick them off as you go.",
  },
  {
    title: "Stats",
    text: "See how many sessions you finished, how long you focused and where the time went by topic.",
  },
  {
    title: "Reviews",
    text: "A morning brief shows yesterday's results and today's plan. An evening review helps you wrap up the day and move what's left over.",
  },
];

export default function AboutPage() {
  return (
    <div className="pl-panel ab-page">
      <h1 className="pl-heading">About Kaizen</h1>
      <p className="ab-lead">
        Kaizen is Japanese for &ldquo;continuous improvement&rdquo;. The app
        helps you get a little better each day: focus on one thing, plan what
        comes next and look back at how it went.
      </p>

      <ul className="ab-list">
        {FEATURES.map((f) => (
          <li key={f.title} className="ab-item">
            <h2 className="ab-title">{f.title}</h2>
            <p className="ab-text">{f.text}</p>
          </li>
        ))}
      </ul>

      <p className="ab-note">
        The timer works without an account. Sign in with Google to save
        sessions, tasks, goals and stats.
      </p>
    </div>
  );
}
