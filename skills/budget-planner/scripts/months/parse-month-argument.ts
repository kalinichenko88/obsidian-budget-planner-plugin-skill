import { addMonths } from './add-months.ts';
import { checkMonth } from './check-month.ts';
import { localDate } from './local-date.ts';

export function parseMonthArgument(value: string | undefined, today: Date): string {
  const current = localDate(today).slice(0, 7);

  if (value === undefined) {
    return addMonths(current, 1);
  }

  checkMonth(value);

  if (value < current) {
    throw new Error(`month ${value}: the skill does not change past months`);
  }

  return value;
}
