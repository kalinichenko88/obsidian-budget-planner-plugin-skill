import { readProperty } from '../front-matter/read-property.ts';

export function readNumberProperty(text: string, name: string): { value: number | null; raw: string | null } {
  const raw = readProperty(text, name);
  const number = raw === null ? Number.NaN : Number(raw);

  return { value: Number.isFinite(number) ? number : null, raw };
}
