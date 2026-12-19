import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { applyRestDefaults, applyThreeSets } from './rest';
import { seedData } from './seed';
import type { AppData, Exercise, Workout } from './types';

const KEY = 'fitale:data:v1';

type Store = {
  ready: boolean;
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  /** Writes the current data right away (before a reload). */
  flush: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(seedData);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as AppData;
          if (parsed?.version === 1) {
            const merged = { ...seedData(), ...parsed };
            // one-time rules (each only touches its own field; history is never changed):
            // rest 3:00 chest/back/legs, 2:30 arms · always 3 sets
            let next: AppData = merged;
            if (parsed.restRule !== 1) next = { ...applyRestDefaults(next), restRule: 1 };
            if (parsed.setsRule !== 1) next = { ...applyThreeSets(next), setsRule: 1 };
            setData(next);
            if (next !== merged) AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [data]);

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), []);
  const latest = useRef(data);
  latest.current = data;
  const flush = useCallback(async () => {
    if (!loaded.current) return;
    await AsyncStorage.setItem(KEY, JSON.stringify(latest.current)).catch(() => {});
  }, []);
  const value = useMemo(() => ({ ready, data, update, flush }), [ready, data, update, flush]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside DataProvider');
  return s;
}

export function findExercise(data: AppData, id: string): { workout: Workout; exercise: Exercise } | null {
  for (const w of data.workouts) {
    const e = w.exercises.find((x) => x.id === id);
    if (e) return { workout: w, exercise: e };
  }
  return null;
}

/** Re-renders every `ms` while `active` is true; returns the current timestamp. */
export function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return active ? now : Date.now();
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
