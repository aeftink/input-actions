import { defineBindings } from '@input-actions/core';

export const appBindings = defineBindings({
  counter: {
    onIncrement: [['action/increment', ['count']]],
  },
  'todo-item': {
    onToggle: (p: { id: string }) => [['action/toggle', ['todos', p.id, 'done']]],
  },
});

declare module '@input-actions/core' {
  interface Register {
    bindings: typeof appBindings;
  }
}
