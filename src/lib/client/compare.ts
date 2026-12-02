"use client";

import { createLocalStore } from "./store";

export const MAX_COMPARE = 3;

export const compareStore = createLocalStore<string[]>("dch.compare.v1", [], (v) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MAX_COMPARE) : [],
);

/** Returns false when the tray is already full. */
export function toggleCompare(id: string): boolean {
  const current = compareStore.read();
  if (current.includes(id)) {
    compareStore.write(current.filter((x) => x !== id));
    return true;
  }
  if (current.length >= MAX_COMPARE) return false;
  compareStore.write([...current, id]);
  return true;
}
