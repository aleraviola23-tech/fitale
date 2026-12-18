import { Share } from 'react-native';

import { backupName } from './backup.shared';
import type { AppData } from './types';

export { backupName, parseBackup } from './backup.shared';
/** Native: share the JSON (save it in Files, send it to yourself…). */
export async function exportBackup(data: AppData): Promise<string> {
  await Share.share({ title: backupName(), message: JSON.stringify(data) });
  return 'Backup pronto: salvalo in File o invialo a te stesso.';
}

/** Native has no file picker here: the profile screen shows a paste box instead. */
export const canPickFile = false;
export async function pickBackupFile(): Promise<string | null> {
  return null;
}
