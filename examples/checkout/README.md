# Checkout — global state chart example

A six-step checkout flow driven entirely by one global state machine on `@input-actions/redux`. The action vocabulary plus the FSM features replace nearly all of the imperative wizard plumbing you'd usually hand-roll.

```
   cart ──→ address ──→ shipping ──→ payment ──→ review ──→ submitting
    ↑          ↑           ↑           ↑            ↑              │
    └──────────┴───────────┴───────────┴────────────┘              │
                       ←─── (back)                                 │
                                                                   ↓
                                       payment ←─── failed ←── submitting
                                                                   │
                                                                   ↓
                                                  confirmed ─→ cart (after 5s)
```

## Library features exercised

| Feature | Where |
|---|---|
| Redux Toolkit adapter | `src/store.ts` — `createReduxStoreSync` with top-level `await` |
| State machine definition | `src/machine.ts` — `checkoutMachine` with `allowedTransitions`, `invariants`, `onEnter` per state |
| `invariants` gates | `address`, `shipping`, `payment` — entry blocked when prerequisite data is incomplete |
| `onEnter` async fetches | `shipping` fetches rates, `review` calculates tax, `submitting` charges the card |
| Action-level `onSuccess` / `onError` | `chargeCard` dispatches `machine/transition` to `confirmed` or `failed` — no useEffect listens to the async op |
| `machine/delay` | `confirmed` schedules an auto-reset to `cart` after 5 seconds |
| Machine-rooted bindings | `wizard.nav` exposes different handlers per mode (`onBack`, `onNext`, `onReset`, `onRetry`); `WizardNav` renders whichever exist |
| Factory bindings | `cart.line` and `catalog.item` take per-instance params for line index, quantity, item id |
| All five async strategies in use | `prevent` (fetch-rates, charge), `allow` (calculate-tax) — the other strategies appear in the [chat example](../chat) |
| Selector subscriptions | `useStore(s => prepare...)` with shallow-equality comparators |
| `useStateMachine` | `StepIndicator` and `MachineInspector` read `currentMode` and `allowedTransitions` |

## Why a state chart for a wizard

Without an FSM, "next/back navigation" lives in component state — booleans, indexes, ternaries scattered across handlers. Recovery (failed → payment) requires reverse plumbing. Async side effects on step entry need `useEffect` chains.

With the FSM:

- **Step transitions are validated centrally.** You can't accidentally land in `payment` without an address — the `invariants` rule blocks it.
- **Step-entry effects are data.** `onEnter: [['action/async', 'fetch-rates', 'fetchShippingRates', ...]]` co-locates "what fires when this state is entered" with the state itself. No `useEffect` watching `mode === 'shipping'`.
- **The async lifecycle drives transitions as data.** The charge action's `onSuccess` / `onError` fields hold `machine/transition` tuples — the action graph closes the loop without observation hooks.
- **The UI renders by mode.** `wizard.nav` is one bindings entry where each mode names which event handlers exist; `WizardNav` reads the resolved set and renders matching buttons. The "what controls are available here" question is answered by data.
- **Devtools see everything.** Redux DevTools shows the full transition history — every step is an inputActions tuple you can replay.

## Run

```sh
pnpm --filter input-actions-checkout-example dev   # http://localhost:3009/
```

Open Redux DevTools (browser extension) while you click through — every transition is a labelled entry with the literal action tuple as payload. The payment handler fails ~1 in 3 times, so the `failed → payment | retry` recovery path will show up within a few attempts.

## Layout

```
src/
├── App.tsx              — provider + mode-keyed step router
├── App.css              — page styling
├── store.ts             — RTK store via @input-actions/redux
├── initialState.ts      — seed catalog + pre-filled cart
├── types.ts             — AppState shape, CheckoutMode union
├── machine.ts           — checkoutMachine + invariant predicates
├── handlers.ts          — async handlers (rates, tax, charge) + pure subtotal/total helpers
├── bindings.ts          — defineBindings: machine-rooted `wizard.nav` + flat & factory entries
├── prepare.ts           — pure prepareUIData selectors with shallow-equality comparators
└── components/
    ├── StepIndicator.tsx     — linear progress strip driven by useStateMachine
    ├── WizardNav.tsx         — shared footer that reads machine-rooted handlers
    ├── CartStep.tsx          — line items + catalog grid (factory bindings)
    ├── AddressStep.tsx       — form fields with flat bindings
    ├── ShippingStep.tsx      — rate cards (factory binding), loading state from _async
    ├── PaymentStep.tsx       — card form with flat bindings
    ├── ReviewStep.tsx        — totals view + onEnter-driven tax calculation
    ├── SubmittingStep.tsx    — spinner; FSM closes the cycle via async onSuccess/onError
    ├── ConfirmedStep.tsx     — success terminal with auto-reset
    ├── FailedStep.tsx        — recovery state with onRetry / onBack handlers
    └── MachineInspector.tsx  — debug panel of currentMode + allowedTransitions
```
