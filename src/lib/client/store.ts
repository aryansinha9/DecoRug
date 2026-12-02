"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny localStorage-backed store shared across tabs. Used for the Shortlist,
 * the Compare tray, Finder answers and saved quote-form progress — all kept on
 * the visitor's device with no account (§7.2).
 */
export function createLocalStore<T>(key: string, fallback: T, validate: (v: unknown) => T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  const read = (): T => {
    if (cache !== undefined) return cache;
    try {
      const raw = window.localStorage.getItem(key);
      cache = raw ? validate(JSON.parse(raw)) : fallback;
    } catch {
      cache = fallback;
    }
    return cache;
  };

  const write = (value: T) => {
    cache = value;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode or storage full: keep in memory for this tab */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = undefined;
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  function useStore(): T {
    return useSyncExternalStore(subscribe, read, () => fallback);
  }

  return { read, write, subscribe, useStore, update: (fn: (v: T) => T) => write(fn(read())) };
}
