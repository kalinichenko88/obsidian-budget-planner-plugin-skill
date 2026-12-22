import type { CommentAmount } from '../models/comment-amount.ts';
import type { Settings } from '../models/settings.ts';

export function readCommentAmount(comment: string, currencies: Settings['currencies']): CommentAmount {
  const text = comment.trimStart();
  const marks = Object.entries(currencies).flatMap(([code, list]) => {
    return list.map((mark) => ({ code, mark: mark.toLowerCase() }));
  });
  const lower = text.toLowerCase();
  const prefix = marks.find(({ mark }) => {
    return lower.startsWith(mark);
  });

  if (prefix) {
    const start = text.slice(prefix.mark.length).trimStart();
    const found = AMOUNT.exec(start);

    if (!found) {
      return NONE;
    }

    return isAmbiguous(start.slice(found[0].length)) ? AMBIGUOUS : amountOf(found[0], prefix.code);
  }

  const found = AMOUNT.exec(text);

  if (!found) {
    return NONE;
  }

  const rest = text.slice(found[0].length);

  if (isAmbiguous(rest)) {
    return AMBIGUOUS;
  }

  const afterSpaces = rest.trimStart().toLowerCase();
  const suffix = marks.find(({ mark }) => {
    return afterSpaces.startsWith(mark) && !LETTER.test(afterSpaces.slice(mark.length, mark.length + 1));
  });

  return suffix ? amountOf(found[0], suffix.code) : NONE;
}

const AMOUNT = /^\d+(\.\d+)?/;
const LETTER = /^\p{L}/u;
const NONE: CommentAmount = { kind: 'none' };
const AMBIGUOUS: CommentAmount = { kind: 'ambiguous' };

function amountOf(digits: string, code: string): CommentAmount {
  return { kind: 'amount', amount: Number(digits), code };
}

function isAmbiguous(rest: string): boolean {
  return /^[, ]\d/.test(rest);
}
