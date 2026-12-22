import { addMonths } from './add-months.ts';

export function parseMonthArgument(value: string | undefined, today: Date): string {
  const current = currentMonth(today);

  if (value === undefined) {
    return addMonths(current, 1);
  }

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new Error(`month: must be YYYY-MM with a month from 01 to 12, got "${value}"`);
  }

  if (value < current) {
    throw new Error(`month ${value}: the skill does not change past months`);
  }

  return value;
}

function currentMonth(today: Date): string {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}
