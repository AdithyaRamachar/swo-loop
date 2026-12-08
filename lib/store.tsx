"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { seed, type Member, type State } from "./model";

const KEY = "swo-loop-v1";
interface Ctx { state: State; update: (id: string, fn: (m: Member) => Member) => void; reset: () => void }
const StoreContext = createContext<Ctx | null>(null);

function load(): State | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as State) : null;
  } catch { return null; }
}
function save(s: State) {
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: keep in memory */ }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  useEffect(() => {
    setState(load() ?? seed());
    // keeps a member tab and a coach tab in step
    const sync = (e: StorageEvent) => { if (e.key === KEY) setState(load() ?? seed()); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const update = useCallback((id: string, fn: (m: Member) => Member) => {
    setState((s) => {
      if (!s) return s;
      const next = { members: s.members.map((m) => (m.id === id ? fn(m) : m)) };
      save(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => { const s = seed(); save(s); setState(s); }, []);
  if (!state) return <p className="loading">Loading demo…</p>;
  return <StoreContext.Provider value={{ state, update, reset }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}
