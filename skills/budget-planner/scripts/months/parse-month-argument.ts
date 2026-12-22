import { addMonths } from './add-months.ts';
import { checkMonth } from './check-month.ts';

export function parseMonthArgument(value: string | undefined, today: Date): string {
  const current = currentMonth(today);

  if (value === undefined) {
    return addMonths(current, 1);
  }

  checkMonth(value);

  if (value < current) {
    throw new Error(`month ${value}: the skill does not change past months`);
  }

  return value;
}

function currentMonth(today: Date): string {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}
