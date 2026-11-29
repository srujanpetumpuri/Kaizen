"use client";
import { useState } from "react";
import { useGoals } from "@/hooks/useGoals";

/** Weekly or monthly goals. target 1 = simple goal; target N = count goal ("4 workouts"). */
export function GoalsPanel({ period, start }: { period: "week" | "month"; start: string }) {
  const { goals, add, bump, remove } = useGoals(true, period, start);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState(1);
  const [unit, setUnit] = useState("");

  return (
    <section className="pl-goals">
      <h3 className="pl-h">{period === "week" ? "Weekly goals" : "Monthly goals"}</h3>

      <form
        className="pl-goalform"
        onSubmit={(e) => {
          e.preventDefault();
          const t = title.trim();
          if (!t) return;
          add(t, Math.min(Math.max(Math.round(target) || 1, 1), 1000), unit.trim());
          setTitle("");
          setTarget(1);
          setUnit("");
        }}
      >
        <input className="pl-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={period === "week" ? "e.g. do a human flag" : "e.g. finish the course"} maxLength={200} aria-label="Goal" />
        <input type="number" className="pl-num" min={1} max={1000} value={target} onChange={(e) => setTarget(Number(e.target.value))} aria-label="Target count (1 = simple goal)" title="Target count (1 = simple goal)" />
        <input className="pl-input pl-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="unit, e.g. workouts" maxLength={30} aria-label="Unit (optional)" />
        <button type="submit" className="nt-btn pl-small">Add goal</button>
      </form>

      {goals.length ? (
        <ul className="pl-list">
          {goals.map((g) => {
            const done = g.progress >= g.target;
            return (
              <li key={g.id} className="pl-goal" data-done={done || undefined}>
                <div className="pl-goalrow">
                  <span className="pl-title">{g.title}</span>
                  <span className="pl-actions">
                    <button type="button" className="pl-icon" onClick={() => bump(g.id, -1)} aria-label="Decrease progress">−</button>
                    <button type="button" className="pl-icon" onClick={() => bump(g.id, 1)} aria-label="Increase progress">+</button>
                    <button type="button" className="pl-icon" onClick={() => remove(g.id)} aria-label="Delete goal">✕</button>
                  </span>
                </div>
                <div className="pl-bar" role="progressbar" aria-valuemin={0} aria-valuemax={g.target} aria-valuenow={g.progress}>
                  <i style={{ width: `${(g.progress / g.target) * 100}%` }} />
                </div>
                <small>
                  {g.target === 1 ? (done ? "Done" : "Not yet") : `${g.progress}/${g.target}${g.unit ? ` ${g.unit}` : ""}`}
                </small>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="pl-empty">No goals yet.</p>
      )}
    </section>
  );
}
