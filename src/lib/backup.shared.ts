import type { AppData } from './types';

export const backupName = () => `fitale-backup-${new Date().toISOString().slice(0, 10)}.json`;

/** Checks that a parsed file looks like FITALE data. */
export function parseBackup(text: string): AppData | null {
  try {
    const d = JSON.parse(text) as AppData;
    if (d && d.version === 1 && Array.isArray(d.workouts) && Array.isArray(d.history)) return { ...d, active: null };
  } catch {
    // not JSON
  }
  return null;
}
