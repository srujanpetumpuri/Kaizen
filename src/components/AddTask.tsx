"use client";
import { useState } from "react";

export function AddTask({ onAdd, placeholder = "New task…" }: { onAdd: (title: string) => void; placeholder?: string }) {
  const [v, setV] = useState("");
  return (
    <form
      className="pl-add"
      onSubmit={(e) => {
        e.preventDefault();
        const t = v.trim();
        if (t) {
          onAdd(t);
          setV("");
        }
      }}
    >
      <input className="pl-input" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} maxLength={200} aria-label={placeholder} />
      <button type="submit" className="nt-btn pl-small" aria-label="Add task">+</button>
    </form>
  );
}
