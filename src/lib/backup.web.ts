import { backupName } from './backup.shared';
import type { AppData } from './types';

export { backupName, parseBackup } from './backup.shared';

/** Web: download a .json file. */
export async function exportBackup(data: AppData): Promise<string> {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'Backup scaricato. Su iPhone lo trovi in File → Download.';
}

export const canPickFile = true;

/** Opens the file chooser and returns the file text (null if cancelled). */
export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      f.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}
