import { useState } from 'react';
import {
  StoreProvider,
  createSimpleStore,
  useActions,
  useDispatch,
  useStateMachine,
  useStore,
  type Action,
  type StateMachineDefinition,
} from '@input-actions/core';
import './demo.css';

// The classic FSM example. Three modes, strictly ordered transitions, plus
// optional onEnter / onExit hooks that fire as data. The demo doubles as an
// action-tuple inspector so visitors see the literal tuple that each
// control dispatches.

const trafficLight: StateMachineDefinition = {
  name: 'light',
  initialState: 'red',
  states: {
    red: {
      allowedTransitions: ['green'],
      onEnter: [['action/save', ['log'], 'red enter']],
    },
    green: {
      allowedTransitions: ['yellow'],
      onEnter: [['action/save', ['log'], 'green enter']],
    },
    yellow: {
      allowedTransitions: ['red'],
      onEnter: [['action/save', ['log'], 'yellow enter']],
    },
  },
};

interface AppState {
  light: { mode: 'red' | 'green' | 'yellow'; error?: string };
  log: string;
}

// Module-scoped store; survives Strict-mode double-mounts.
const store = createSimpleStore<AppState>({
  light: { mode: 'red' },
  log: 'init',
});

export default function TrafficLightDemo() {
  return (
    <StoreProvider store={store} stateMachines={[trafficLight]}>
      <Light />
    </StoreProvider>
  );
}

function Light() {
  const { currentMode, allowedTransitions } = useStateMachine('light');
  const error = useStore<AppState, string | undefined>(
    (s) => s.light.error,
  );
  const log = useStore<AppState, string>((s) => s.log);
  const actions = useActions();
  const dispatch = useDispatch();

  // Demo-side log of every machine action dispatched. Records the literal
  // tuple alongside firing it through the executor.
  const [history, setHistory] = useState<Action[]>([]);
  const tracked = (input: Action) => () => {
    setHistory((prev) => [input, ...prev].slice(0, 8));
    actions(input)();
  };

  // For machine/sequence demo — clears the local history so the sequence
  // entries are easy to spot.
  const runSequence = () => {
    setHistory([]);
    // Sequence: red → green → yellow → red, all in one tuple.
    const seq: Action = [
      'machine/sequence',
      'light',
      [{ mode: 'green' }, { mode: 'yellow' }, { mode: 'red' }],
    ];
    setHistory((prev) => [seq, ...prev]);
    dispatch(seq);
  };

  return (
    <div className="ia-demo">
      <div className="ia-demo__row" style={{ justifyContent: 'space-between' }}>
        <div
          className="ia-tl"
          style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
        >
          <Lamp colour="red" active={currentMode === 'red'} />
          <Lamp colour="orange" active={currentMode === 'yellow'} />
          <Lamp colour="green" active={currentMode === 'green'} />
          <span className="ia-demo__label" style={{ marginLeft: '0.5rem' }}>
            mode: <code>{currentMode}</code>
          </span>
        </div>
        <span className="ia-demo__label">log: {log}</span>
      </div>

      <div className="ia-demo__row">
        <button
          type="button"
          className="ia-demo__button"
          onClick={tracked(['machine/transition', 'light', 'green'])}
          disabled={!allowedTransitions.includes('green')}
        >
          → green
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={tracked(['machine/transition', 'light', 'yellow'])}
          disabled={!allowedTransitions.includes('yellow')}
        >
          → yellow
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={tracked(['machine/transition', 'light', 'red'])}
          disabled={!allowedTransitions.includes('red')}
        >
          → red
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={tracked(['machine/force', 'light', 'green'])}
        >
          force → green
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={runSequence}
        >
          sequence (g → y → r)
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={tracked(['action/save', ['light'], { mode: 'red' }])}
        >
          reset
        </button>
      </div>

      {error && (
        <p
          className="ia-demo__label"
          style={{ color: 'var(--sl-color-red, #f0726a)' }}
        >
          {error}
        </p>
      )}

      <p className="ia-demo__caption">Dispatched machine actions</p>
      <ol
        className="ia-demo__state"
        style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
      >
        {history.length === 0 && (
          <li style={{ color: 'var(--sl-color-gray-3)', fontStyle: 'italic' }}>
            Click a control to see the action tuple.
          </li>
        )}
        {history.map((a, i) => (
          <li key={history.length - i}>
            <code>{JSON.stringify(a)}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Lamp({
  colour,
  active,
}: {
  colour: 'red' | 'orange' | 'green';
  active: boolean;
}) {
  const colourMap = {
    red: '#e0524a',
    orange: '#d1a64a',
    green: '#46c771',
  };
  return (
    <span
      style={{
        width: '1.25rem',
        height: '1.25rem',
        borderRadius: '50%',
        background: active ? colourMap[colour] : 'var(--sl-color-gray-6)',
        boxShadow: active ? `0 0 12px ${colourMap[colour]}80` : 'none',
        transition: 'background 120ms ease, box-shadow 120ms ease',
      }}
    />
  );
}
