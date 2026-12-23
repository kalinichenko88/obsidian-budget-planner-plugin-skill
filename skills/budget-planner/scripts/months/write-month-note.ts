import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Writes the note in place, as Obsidian does, so the note keeps its inode, mode, created time and links.
// Until the new text is in place, the old text waits in a backup; a failed write puts the old text back.
export function writeMonthNote(root: string, month: string, path: string, oldText: string, newText: string): void {
  const backup = join(root, '.budget-planner/backup', `${month}.md`);

  if (existsSync(backup)) {
    throw new Error(
      `${backup} holds the text of a note before a failed write: compare it with ${path}, restore the note from it if the note lost text, then delete it`,
    );
  }

  mkdirSync(dirname(backup), { recursive: true });
  writeOrRemove(backup, oldText);

  try {
    writeFileSync(path, newText);
  } catch (error) {
    restore(path, oldText, backup, error);
  }

  rmSync(backup);
}

// A part of a backup must not stay: the next write would take it for the text of a failed write.
function writeOrRemove(path: string, text: string): void {
  try {
    writeFileSync(path, text);
  } catch (error) {
    rmSync(path, { force: true });
    throw error;
  }
}

// ponytail: a write that failed before it changed the note (a read-only note) fails the restore too and keeps
// the backup; compare the note with oldText before the restore if that case matters.
function restore(path: string, oldText: string, backup: string, error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);

  try {
    writeFileSync(path, oldText);
  } catch {
    throw new Error(`${message}; the restore failed too: the note can have lost text, and its text before the write is in ${backup}`);
  }

  rmSync(backup);
  throw error;
}
