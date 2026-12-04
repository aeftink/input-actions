import type { Action } from '@input-actions/core';

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

export interface AppState {
  draft: string;
  todos: Record<string, Todo | undefined>;
  wizard: { mode: WizardMode };
}

export type WizardMode = 'editing' | 'reviewing' | 'submitted';

export const initialState: AppState = {
  draft: '',
  todos: {},
  wizard: { mode: 'editing' },
};

// Pure derivation: state → props. Same shape consumed by both the inline
// column and the bindings column; the only difference between the two is
// who supplies the event handlers.
export interface UIData {
  draft: string;
  visibleTodos: Todo[];
  hasDraft: boolean;
}

export interface TodoItemProps {
  todo: Todo;
  // Inline column receives action tuples to dispatch directly. The bindings
  // column ignores these and looks behaviour up by id instead.
  toggleAction: Action;
  deleteAction: Action;
}

export function prepareUIData(state: AppState): UIData {
  const todos = Object.values(state.todos).filter(
    (t): t is Todo => t !== undefined,
  );
  return {
    draft: state.draft,
    visibleTodos: todos,
    hasDraft: state.draft.trim().length > 0,
  };
}
