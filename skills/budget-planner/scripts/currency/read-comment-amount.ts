import type { Settings } from '../models/settings.ts';

export function readCommentAmount(comment: string, currencies: Settings['currencies']): CommentAmount {
  const text = comment.trimStart();
  const marks = Object.entries(currencies).flatMap(([code, list]) => {
    return list.map((mark) => {
      return { code, mark: mark.toLowerCase() };
    });
  });
  const lower = text.toLowerCase();
  const prefixes = marks
    .filter(({ mark }) => {
      return lower.startsWith(mark);
    })
    .sort((first, second) => {
      return second.mark.length - first.mark.length;
    });

  for (const prefix of prefixes) {
    const start = text.slice(prefix.mark.length).trimStart();
    const found = AMOUNT.exec(start);

    if (found) {
      return isAmbiguous(start.slice(found[0].length)) ? AMBIGUOUS : amountOf(found[0], prefix.code);
    }
  }

  if (prefixes.length > 0) {
    return NONE;
  }

  const group = GROUP.exec(text);

  if (!group) {
    return NONE;
  }

  const afterSpaces = text.slice(group[0].length).trimStart().toLowerCase();
  const suffix = marks.find(({ mark }) => {
    return afterSpaces.startsWith(mark) && !LETTER.test(afterSpaces.slice(mark.length, mark.length + 1));
  });

  if (!suffix) {
    return NONE;
  }

  return PLAIN_AMOUNT.test(group[0]) ? amountOf(group[0], suffix.code) : AMBIGUOUS;
}

export type CommentAmount = { kind: 'none' } | { kind: 'amount'; amount: number; code: string } | { kind: 'ambiguous' };

const AMOUNT = /^\d+(\.\d+)?/;
const PLAIN_AMOUNT = /^\d+(\.\d+)?$/;
const GROUP = /^\d+(?:[,. ]\d+)*/;
const LETTER = /^\p{L}/u;
const NONE: CommentAmount = { kind: 'none' };
const AMBIGUOUS: CommentAmount = { kind: 'ambiguous' };

function amountOf(digits: string, code: string): CommentAmount {
  return { kind: 'amount', amount: Number(digits), code };
}

function isAmbiguous(rest: string): boolean {
  return /^[, ]\d/.test(rest);
}
