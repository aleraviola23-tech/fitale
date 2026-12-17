import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import type { Exercise } from './types';

/**
 * ExerciseDB (RapidAPI) lookup for the animated exercise demos.
 *
 * Put your key in `.env` as EXPO_PUBLIC_EXERCISEDB_KEY (see .env.example).
 * Without a key the app shows the built-in animated 3D placeholder.
 */
const HOST = 'exercisedb.p.rapidapi.com';
export const EXERCISEDB_KEY = process.env.EXPO_PUBLIC_EXERCISEDB_KEY ?? '';
const CACHE = 'fitale:exdb:';

async function lookupId(query: string): Promise<string | null> {
  const cacheKey = CACHE + query.toLowerCase();
  const cached = await AsyncStorage.getItem(cacheKey).catch(() => null);
  if (cached) return cached === '-' ? null : cached;
  const res = await fetch(`https://${HOST}/exercises/name/${encodeURIComponent(query.toLowerCase())}?limit=1`, {
    headers: { 'X-RapidAPI-Key': EXERCISEDB_KEY, 'X-RapidAPI-Host': HOST },
  });
  if (!res.ok) throw new Error(`ExerciseDB ${res.status}`);
  const list = (await res.json()) as { id?: string }[];
  const id = list?.[0]?.id ?? null;
  await AsyncStorage.setItem(cacheKey, id ?? '-').catch(() => {});
  return id;
}

/** Returns an animated GIF url for the exercise, or null to use the placeholder. */
export function useExerciseMedia(ex: Pick<Exercise, 'mediaUrl' | 'mediaQuery' | 'name'>): string | null {
  const [url, setUrl] = useState<string | null>(ex.mediaUrl || null);
  useEffect(() => {
    if (ex.mediaUrl) {
      setUrl(ex.mediaUrl);
      return;
    }
    setUrl(null);
    if (!EXERCISEDB_KEY || !ex.mediaQuery) return;
    let alive = true;
    lookupId(ex.mediaQuery)
      .then((id) => {
        if (alive && id) {
          setUrl(`https://${HOST}/image?exerciseId=${id}&resolution=360&rapidapi-key=${EXERCISEDB_KEY}`);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ex.mediaUrl, ex.mediaQuery]);
  return url;
}
