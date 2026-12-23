export type CommentAmount = { kind: 'none' } | { kind: 'amount'; amount: number; code: string } | { kind: 'ambiguous' };
