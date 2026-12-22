"use client";
import { useCallback } from "react";
import { useRemote } from "./useRemote";
import { api } from "@/lib/client";
import type { Dish, DishInput, DishNote } from "@/lib/dish";

const byName = (ds: Dish[]) =>
  [...ds].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));

const pickDishes = (r: { dishes: Dish[] }) => r.dishes;

export type DishStore = ReturnType<typeof useDishes>;

/** Every dish the user has saved, with its notes. The actions resolve to null / false when a save failed. */
export function useDishes(enabled: boolean) {
  const {
    data: dishes,
    setData: setDishes,
    loading,
  } = useRemote<{ dishes: Dish[] }, Dish[]>(
    "dishes",
    "/api/dishes",
    [],
    pickDishes,
    enabled,
  );

  const create = useCallback(async (input: DishInput) => {
    const r = await api<{ dish: Dish }>("/api/dishes", {
      method: "POST",
      json: input,
    });
    if (r) setDishes((ds) => byName([...ds, r.dish]));
    return r?.dish ?? null;
  }, [setDishes]);

  const update = useCallback(async (id: string, input: DishInput) => {
    const r = await api<{ dish: Omit<Dish, "notes"> }>(`/api/dishes/${id}`, {
      method: "PATCH",
      json: input,
    });
    if (r)
      setDishes((ds) =>
        byName(ds.map((x) => (x.id === id ? { ...x, ...r.dish } : x))),
      );
    return r !== null;
  }, [setDishes]);

  const remove = useCallback(async (id: string) => {
    const r = await api<{ ok: boolean }>(`/api/dishes/${id}`, {
      method: "DELETE",
    });
    if (r) setDishes((ds) => ds.filter((x) => x.id !== id));
    return r !== null;
  }, [setDishes]);

  const addNote = useCallback(async (id: string, text: string) => {
    const r = await api<{ note: DishNote }>(`/api/dishes/${id}/notes`, {
      method: "POST",
      json: { text },
    });
    if (r)
      setDishes((ds) =>
        ds.map((x) => (x.id === id ? { ...x, notes: [...x.notes, r.note] } : x)),
      );
    return r?.note ?? null;
  }, [setDishes]);

  const removeNote = useCallback(async (id: string, noteId: string) => {
    const r = await api<{ ok: boolean }>(
      `/api/dishes/${id}/notes?note=${noteId}`,
      { method: "DELETE" },
    );
    if (r)
      setDishes((ds) =>
        ds.map((x) =>
          x.id === id ? { ...x, notes: x.notes.filter((m) => m.id !== noteId) } : x,
        ),
      );
    return r !== null;
  }, [setDishes]);

  return { dishes, loading, create, update, remove, addNote, removeNote };
}
