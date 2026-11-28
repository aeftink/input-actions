// Fixture state type for valid-paths tests. Covers the shapes the rule has
// to walk: nested objects, Record<string, T>, Record<LiteralUnion, T>,
// arrays, literal unions, optional and nullable fields.
export type Tab = 'public' | 'contacts';
export type Mode = 'idle' | 'review' | 'done';

export interface User {
  name: string;
  age: number;
  admin: boolean;
}

export interface AppState {
  count: number;
  flag: boolean;
  title: string;
  mode: Mode;
  draft: { amount: string; note?: string; completedId: string | null };
  users: Record<string, User>;
  order: Record<Tab, string[]>;
  tags: string[];
  items: { qty: number }[];
  loose: any;
}

// A second type in another file with the same basename suffix, so
// `typeFile` boundary matching can be tested (`otherstate.ts`).
