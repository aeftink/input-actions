// Type-level tests for typed bindings (ADR 0026). Run by `vitest run`
// (typecheck mode). Uses `BoundActionsFn<typeof record>` directly; the
// app-wide `Register` augmentation is exercised by the RWA example's build.
import { describe, expectTypeOf, test } from 'vitest';
import { defineBindings, type BoundActionsFn, type BoundHandler } from './bindings.js';
import { useLocalActions } from './hooks/useLocalActions.js';
import { useBoundActions } from './store/StoreProvider.js';

const bindings = defineBindings({
  'static.input': {
    onChange: [['action/save', ['q'], 'event/target.value']],
  },
  'todo.toggle': {
    onToggle: (p: { id: string }) => [['action/toggle', ['todos', p.id, 'done']]],
  },
  'tabs': {
    // Factory reading the callback's own argument.
    onSelect: (_p: { group: string }, tab: 'a' | 'b') => [['action/save', ['tab'], tab]],
  },
  'mixed': {
    onA: (p: { x: number }) => [['action/save', ['x'], p.x]],
    onB: (p: { y: string }) => [['action/save', ['y'], p.y]],
  },
  'no-param-factory': {
    onClick: () => [['action/increment', ['n']]],
  },
  'wizard': {
    machine: 'w',
    modes: {
      one: { onNext: [['machine/transition', 'w', 'two']] },
      two: { onBack: [['machine/transition', 'w', 'one']] },
    },
    default: { onReset: [['machine/force', 'w', 'one']] },
  },
});

declare const bound: BoundActionsFn<typeof bindings>;

describe('BoundActionsFn — typed against a record', () => {
  test('ids are checked', () => {
    // @ts-expect-error unknown id
    bound('static.inptu');
  });

  test('static entries take no params and expose exactly their events', () => {
    const h = bound('static.input');
    expectTypeOf(h).toEqualTypeOf<{ onChange: BoundHandler }>();
    // @ts-expect-error not an event of this entry
    h.onClick;
  });

  test('factory params are required and checked', () => {
    bound('todo.toggle', { id: '1' });
    // @ts-expect-error params missing
    bound('todo.toggle');
    // @ts-expect-error wrong param shape
    bound('todo.toggle', { id: 1 });
  });

  test('factory call args become the handler signature', () => {
    const h = bound('tabs', { group: 'g' });
    expectTypeOf(h.onSelect).parameters.toEqualTypeOf<['a' | 'b']>();
    h.onSelect('a');
    // @ts-expect-error not a valid tab
    h.onSelect('c');
  });

  test('params from several factories are intersected', () => {
    bound('mixed', { x: 1, y: 'y' });
    // @ts-expect-error y missing
    bound('mixed', { x: 1 });
  });

  test('a factory without params keeps params optional', () => {
    bound('no-param-factory');
  });

  test('machine-rooted entries expose every mode event plus default, each optional', () => {
    const h = bound('wizard');
    expectTypeOf(h).toEqualTypeOf<{
      onNext?: BoundHandler;
      onBack?: BoundHandler;
      onReset?: BoundHandler;
    }>();
  });
});

describe('unregistered — loose, as before', () => {
  test('useBoundActions accepts any id and params', () => {
    expectTypeOf(useBoundActions).toEqualTypeOf<
      (id: string, params?: unknown) => Record<string, BoundHandler>
    >();
  });
});

describe('getBoundActions infers from the record passed to useLocalActions', () => {
  test('typed without registration', () => {
    // Type-only: never called at runtime.
    const typed = () => {
      const { getBoundActions } = useLocalActions({ n: 0 }, {}, [], bindings);
      getBoundActions('todo.toggle', { id: 'x' }).onToggle();
      // @ts-expect-error unknown id
      getBoundActions('nope');
      // @ts-expect-error params missing
      getBoundActions('todo.toggle');
    };
    const loose = () => {
      const { getBoundActions } = useLocalActions({ n: 0 });
      getBoundActions('anything', { any: 1 });
    };
    expectTypeOf(typed).toBeFunction();
    expectTypeOf(loose).toBeFunction();
  });
});
