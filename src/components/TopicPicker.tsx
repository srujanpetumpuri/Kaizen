"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronUp, Plus } from "lucide-react";
import type { TopicsState } from "@/hooks/useTopics";
import { NO_TOPIC_COLOR, NO_TOPIC_LABEL, TOPIC_NAME_MAX } from "@/lib/topics";

/** Topic dropdown next to the play button: pick one or type a new name. Locked while a session runs. */
export function TopicPicker({
  state,
  locked,
}: {
  state: TopicsState;
  locked: boolean;
}) {
  const { topics, selectedId, select, create } = state;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const current = topics.find((t) => t.id === selectedId) ?? null;
  const isOpen = open && !locked;

  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  const choose = (id: string | null) => {
    select(id);
    setOpen(false);
  };

  const submit = async () => {
    const name = draft.trim();
    if (!name || busy) return;
    setBusy(true);
    const ok = await create(name);
    setBusy(false);
    if (ok) {
      setDraft("");
      setOpen(false);
    }
  };

  return (
    <div className="nt-topic" ref={root}>
      <button
        type="button"
        className="nt-btn nt-topic-btn"
        onClick={() => setOpen((o) => !o)}
        disabled={locked}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title={locked ? "Topic is locked while a session is running" : "Pick a topic"}
      >
        <span
          className="nt-swatch"
          style={{ background: current?.color ?? NO_TOPIC_COLOR }}
          aria-hidden="true"
        />
        <span className="nt-topic-name">{current?.name ?? NO_TOPIC_LABEL}</span>
        <ChevronUp size={14} strokeWidth={3} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="nt-topic-pop">
          <ul role="listbox" aria-label="Topic" className="nt-topic-list">
            <li role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={!current}
                className="nt-topic-opt"
                onClick={() => choose(null)}
              >
                <span className="nt-swatch" style={{ background: NO_TOPIC_COLOR }} aria-hidden="true" />
                {NO_TOPIC_LABEL}
              </button>
            </li>
            {topics.map((t) => (
              <li role="presentation" key={t.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={t.id === selectedId}
                  className="nt-topic-opt"
                  onClick={() => choose(t.id)}
                >
                  <span className="nt-swatch" style={{ background: t.color ?? NO_TOPIC_COLOR }} aria-hidden="true" />
                  {t.name}
                </button>
              </li>
            ))}
          </ul>
          <div className="nt-topic-new">
            <input
              className="pl-input"
              value={draft}
              maxLength={TOPIC_NAME_MAX}
              placeholder="New topic…"
              aria-label="New topic name"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
            <button
              type="button"
              className="pl-icon"
              onClick={submit}
              disabled={!draft.trim() || busy}
              aria-label="Add topic"
              title="Add topic"
            >
              <Plus size={14} strokeWidth={3} strokeLinecap="square" strokeLinejoin="miter" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
