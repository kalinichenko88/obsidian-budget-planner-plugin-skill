export type CommentAmount = NoAmount | FoundAmount | AmbiguousAmount;

export type NoAmount = { kind: 'none' };

export type FoundAmount = { kind: 'amount'; amount: number; code: string };

export type AmbiguousAmount = { kind: 'ambiguous' };
