export function readProperty(text: string, name: string): string | null {
  const match = FRONT_MATTER.exec(text);

  if (!match) {
    return null;
  }

  const prefix = `${name}:`;
  const line = (match[2] ?? '').split(/\r?\n/).find((entry) => {
    return entry.startsWith(prefix);
  });
  const value = line?.slice(prefix.length).trim();

  return value ? value : null;
}

const FRONT_MATTER = /^---(\r?\n)((?:[\s\S]*?\r?\n)?)---(?=\r?\n|$)/;
