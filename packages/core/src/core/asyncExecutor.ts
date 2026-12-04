import {
  Action,
  AsyncConcurrencyStrategy,
  AsyncHandlerContext,
  AsyncHandlers,
  AsyncOperation,
  AsyncOptions,
} from '../types.js';
import { createComponentLogger } from '../utils/logger.js';

const logger = createComponentLogger('asyncExecutor');

export const ASYNC_STATE_KEY = '_async';

interface QueueEntry {
  operationType: string;
  args: any[];
  strategy: AsyncConcurrencyStrategy;
  onSuccess?: Action[];
  onError?: Action[];
}

export interface AsyncExecutorRefs {
  controllers: Map<string, AbortController>;
  debounceTimers: Map<string, ReturnType<typeof setTimeout>>;
  queues: Map<string, QueueEntry[]>;
}

export interface AsyncExecutorDeps {
  dispatch: (action: Action) => void;
  getState: () => any;
  asyncHandlers: AsyncHandlers;
}

export function createAsyncExecutorRefs(): AsyncExecutorRefs {
  return {
    controllers: new Map(),
    debounceTimers: new Map(),
    queues: new Map(),
  };
}

export function disposeAsyncExecutorRefs(refs: AsyncExecutorRefs): void {
  refs.controllers.forEach((controller) => controller.abort());
  refs.controllers.clear();
  refs.debounceTimers.forEach((timer) => clearTimeout(timer));
  refs.debounceTimers.clear();
  refs.queues.clear();
}

export function getAsyncOpFromState(
  state: any,
  operationId: string,
): AsyncOperation | undefined {
  return state?.[ASYNC_STATE_KEY]?.[operationId];
}

const VALID_STRATEGIES: AsyncConcurrencyStrategy[] = [
  'allow',
  'prevent',
  'cancel',
  'queue',
  'debounce',
];

function isOptionsObject(x: unknown): x is AsyncOptions {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

export function createAsyncExecutor(
  deps: AsyncExecutorDeps,
  refs: AsyncExecutorRefs,
) {
  const { dispatch, getState, asyncHandlers } = deps;

  const setAsyncOp = (operationId: string, op: AsyncOperation): void => {
    dispatch(['action/save', [ASYNC_STATE_KEY, operationId], op]);
  };

  const patchAsyncOp = (
    operationId: string,
    patch: Partial<AsyncOperation>,
  ): void => {
    dispatch(['action/merge', [ASYNC_STATE_KEY, operationId], patch]);
  };

  async function runOperation(
    operationId: string,
    operationType: string,
    operationArgs: any[],
    strategy: AsyncConcurrencyStrategy,
    onSuccess?: Action[],
    onError?: Action[],
  ): Promise<void> {
    const controller = new AbortController();
    refs.controllers.set(operationId, controller);

    setAsyncOp(operationId, {
      id: operationId,
      status: 'loading',
      startTime: Date.now(),
      strategy,
    });

    try {
      const context: AsyncHandlerContext = {
        signal: controller.signal,
        getState,
      };
      const result = await asyncHandlers[operationType](...operationArgs, context);

      if (!controller.signal.aborted) {
        patchAsyncOp(operationId, {
          status: 'success',
          data: result,
          endTime: Date.now(),
        });

        // Action-level follow-ups fire first.
        onSuccess?.forEach((action) => dispatch(action));

        // Handler-returned follow-ups (legacy/escape hatch) fire after.
        if (result?.successActions) {
          (result.successActions as Action[]).forEach((action) =>
            dispatch(action),
          );
        }
      }
    } catch (err: any) {
      if (!controller.signal.aborted) {
        patchAsyncOp(operationId, {
          status: 'error',
          error: err?.message ?? String(err),
          endTime: Date.now(),
        });

        onError?.forEach((action) => dispatch(action));

        if (err?.errorActions) {
          (err.errorActions as Action[]).forEach((action) => dispatch(action));
        }
      }
    } finally {
      // Only delete if it's still our controller — a `cancel` strategy may
      // have replaced it with a newer one before we finished.
      if (refs.controllers.get(operationId) === controller) {
        refs.controllers.delete(operationId);
      }

      // Drain the queue, but only on a clean completion. If aborted (cancel
      // strategy), drop the backlog — the user explicitly tore this down.
      if (!controller.signal.aborted) {
        const queue = refs.queues.get(operationId);
        if (queue && queue.length > 0) {
          const next = queue.shift()!;
          if (queue.length === 0) refs.queues.delete(operationId);
          // Don't await — keep this finally block synchronous-looking.
          runOperation(
            operationId,
            next.operationType,
            next.args,
            next.strategy,
            next.onSuccess,
            next.onError,
          );
        }
      }
    }
  }

  return async function executeAsync(action: Action): Promise<void> {
    const [actionType, ...args] = action as [string, ...any[]];

    let strategy: AsyncConcurrencyStrategy = 'allow';
    let operationArgs: any[] = args;
    let onSuccess: Action[] | undefined;
    let onError: Action[] | undefined;
    let optionsDelay: number | undefined;

    switch (actionType) {
      case 'action/async-prevent':
        strategy = 'prevent';
        break;
      case 'action/async-cancel':
        strategy = 'cancel';
        break;
      case 'action/async-queue':
        strategy = 'queue';
        break;
      case 'action/async-debounce':
        strategy = 'debounce';
        break;
      case 'action/async':
        // Slot 3 (args[2]) may be a strategy string, an options object, or
        // a regular handler arg. Parse defensively.
        if (typeof args[2] === 'string' && VALID_STRATEGIES.includes(args[2] as AsyncConcurrencyStrategy)) {
          strategy = args[2] as AsyncConcurrencyStrategy;
          operationArgs = [args[0], args[1], ...args.slice(3)];
        } else if (isOptionsObject(args[2])) {
          const opts = args[2] as AsyncOptions;
          strategy = opts.strategy ?? 'allow';
          onSuccess = opts.onSuccess;
          onError = opts.onError;
          optionsDelay = opts.delay;
          operationArgs = [args[0], args[1], ...args.slice(3)];
        }
        break;
      default:
        return;
    }

    const [operationId, operationType, ...restArgs] = operationArgs as [
      string,
      string,
      ...any[],
    ];

    if (!asyncHandlers[operationType]) {
      logger.error(`Unknown async operation: ${operationType}`);
      return;
    }

    // `controllers` is the source of truth for "is something in flight right
    // now" — it's mutated synchronously in `runOperation`, whereas store
    // state updates are batched and would read stale within a single tick.
    const isInFlight = refs.controllers.has(operationId);

    switch (strategy) {
      case 'prevent':
        // Block while one is in flight; once it completes, future calls run.
        if (isInFlight) return;
        break;

      case 'cancel':
        if (isInFlight) {
          refs.controllers.get(operationId)!.abort();
          patchAsyncOp(operationId, { status: 'cancelled' });
        }
        // Cancel = "tear this down": drop any queued backlog too. Otherwise
        // the new op's `finally` would silently resume the cancelled queue.
        refs.queues.delete(operationId);
        break;

      case 'queue':
        if (isInFlight) {
          const queue = refs.queues.get(operationId) ?? [];
          queue.push({
            operationType,
            args: restArgs,
            strategy,
            onSuccess,
            onError,
          });
          refs.queues.set(operationId, queue);
          return;
        }
        break;

      case 'debounce': {
        // Delay can come from the options bag or as the first positional arg
        // after operationType (matches the dedicated `action/async-debounce`
        // tuple shape).
        let delay: number;
        let actualArgs: any[];
        if (optionsDelay !== undefined) {
          delay = optionsDelay;
          actualArgs = restArgs;
        } else if (typeof restArgs[0] === 'number') {
          delay = restArgs[0];
          actualArgs = restArgs.slice(1);
        } else {
          delay = 300;
          actualArgs = restArgs;
        }

        const existing = refs.debounceTimers.get(operationId);
        if (existing) clearTimeout(existing);

        const timer = setTimeout(() => {
          refs.debounceTimers.delete(operationId);
          // Latest call wins. An earlier call still running shares the same
          // `_async[operationId]` slot; if it settled after this one, its
          // stale result would overwrite this one's.
          const running = refs.controllers.get(operationId);
          if (running) {
            running.abort();
            patchAsyncOp(operationId, { status: 'cancelled' });
          }
          runOperation(operationId, operationType, actualArgs, strategy, onSuccess, onError);
        }, delay);
        refs.debounceTimers.set(operationId, timer);
        return;
      }
    }

    await runOperation(operationId, operationType, restArgs, strategy, onSuccess, onError);
  };
}
