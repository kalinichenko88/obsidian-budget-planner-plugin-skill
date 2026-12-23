export function setProperty(text: string, name: string, value: number): string {
  const line = `${name}: ${value}`;
  const match = FRONT_MATTER.exec(text);

  if (!match) {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';

    return `---${eol}${line}${eol}---${eol}${text}`;
  }

  const eol = match[1] ?? '\n';
  const body = match[2] ?? '';
  const existing = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:.*$`, 'm');
  const newBody = existing.test(body)
    ? body.replace(existing, () => {
        return line;
      })
    : `${body}${line}${eol}`;

  return `---${eol}${newBody}---${text.slice(match[0].length)}`;
}

const FRONT_MATTER = /^---(\r?\n)((?:[\s\S]*?\r?\n)?)---(?=\r?\n|$)/;
