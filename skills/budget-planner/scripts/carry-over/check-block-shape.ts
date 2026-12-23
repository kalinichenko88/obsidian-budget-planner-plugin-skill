import type { MonthNote } from '../models/month-note.ts';
import { NO_CATEGORY_ID } from '../plugin/parse-budget.ts';

export function checkBlockShape(note: MonthNote): void {
  const { categories, rows } = note.budget;

  if (categories.has(NO_CATEGORY_ID)) {
    throw new Error(
      `${note.path}: the budget block has rows and no category line (plugin issue #58). Add a category line above the rows, then run again.`,
    );
  }

  if ((rows.get(NO_CATEGORY_ID) ?? []).length > 0) {
    throw new Error(
      `${note.path}: the budget block has rows above its first category line (plugin issue #57). Add a category line above those rows, then run again.`,
    );
  }
}
