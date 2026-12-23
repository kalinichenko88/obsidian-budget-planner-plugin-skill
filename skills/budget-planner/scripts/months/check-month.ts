export function checkMonth(value: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new Error(`month: must be YYYY-MM with a month from 01 to 12, got "${value}"`);
  }

  return value;
}
