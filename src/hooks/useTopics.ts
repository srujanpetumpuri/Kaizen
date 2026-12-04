"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

export type Topic = { id: string; name: string; color: string | null };

const LAST_KEY = "kaizen:topic";

/** Signed-in only. Loads the topics and remembers the last pick in this browser. */
export function useTopics(enabled: boolean) {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    api<{ topics: Topic[] }>("/api/topics").then((r) => {
      if (off || !r) return;
      setTopics(r.topics);
      let last: string | null = null;
      try {
        last = localStorage.getItem(LAST_KEY);
      } catch {}
      setSelectedId(r.topics.some((t) => t.id === last) ? last : null);
    });
    return () => {
      off = true;
    };
  }, [enabled]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    try {
      if (id) localStorage.setItem(LAST_KEY, id);
      else localStorage.removeItem(LAST_KEY);
    } catch {}
  }, []);

  /** Picks the topic with this name, creating it first if it is new (matched ignoring case). */
  const create = useCallback(
    async (name: string) => {
      const r = await api<{ topic: Topic }>("/api/topics", {
        method: "POST",
        json: { name },
      });
      if (!r) return false;
      setTopics((ts) => (ts.some((t) => t.id === r.topic.id) ? ts : [...ts, r.topic]));
      select(r.topic.id);
      return true;
    },
    [select],
  );

  return {
    topics: enabled ? topics : [],
    selectedId: enabled ? selectedId : null,
    select,
    create,
  };
}

export type TopicsState = ReturnType<typeof useTopics>;
