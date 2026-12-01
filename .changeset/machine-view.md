---
"@input-actions/core": minor
---

Machine views are now one shared implementation with an exported `MachineView` type, returned by `useStateMachine` and `useLocalActions().getMachine`.

- `canTransitionTo` and `validateTransition` now check from the latest mode and state when called. Before, the global hook paired the mode from its last render with the latest state, so a handler holding an older view could get the wrong answer.
- With no machines configured, both forms now give the same rejection ("No state machines configured") and warn once.
- New `useMachines()` (`@beta`) returns `getMachine(name)` for any configured machine, for use in loops and conditions.
- New `StateMachineValidator.getMachineNames()`.
