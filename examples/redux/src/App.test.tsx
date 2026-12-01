import { Theme } from '@radix-ui/themes';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from './App';
import type { AppState, StoreInstance } from './store';

// Runs before the imports above, so Redux Toolkit sees a "DevTools extension"
// when it evaluates composeWithDevTools. The stub records every action the
// store reduces, which is what the real extension would show.
const devtools = vi.hoisted(() => {
  type Reducer = (state: unknown, action: { type: string }) => unknown;
  type CreateStore = (reducer: Reducer, ...rest: unknown[]) => unknown;
  type Enhancer = (next: CreateStore) => CreateStore;
  const actions: Array<{ type: string; payload?: unknown }> = [];
  const record: Enhancer = (createStore) => (reducer, ...rest) =>
    createStore((state, action) => {
      actions.push(action);
      return reducer(state, action);
    }, ...rest);
  (window as unknown as Record<string, unknown>).__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ =
    () =>
    (...enhancers: Enhancer[]) =>
      [record, ...enhancers].reduce((f, g) => (next) => f(g(next)));
  return { actions, store: null as StoreInstance | null };
});

// Keep a handle on the store the app creates so tests can check Redux state.
vi.mock('./store', async (importOriginal) => {
  const mod = await importOriginal<typeof import('./store')>();
  return {
    ...mod,
    createAppStore: async () => {
      devtools.store = await mod.createAppStore();
      return devtools.store;
    },
  };
});

const state = (): AppState => devtools.store!.getState();
const last = <T,>(list: T[]): T | undefined => list[list.length - 1];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
  devtools.actions.length = 0;
  // The app turns on DEBUG logging and logs store creation.
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
  // Radix Themes measures layout; jsdom has neither API.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function renderApp() {
  render(
    <Theme>
      <App />
    </Theme>,
  );
  expect(screen.getByText(/Initializing Redux Store/)).toBeTruthy();
  await screen.findByRole('heading', { name: /Dashboard/ });
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const header = () => screen.getByRole('heading', { name: /Redux Project Manager/ }).closest('div')!.parentElement!;

describe('redux dashboard', () => {
  test('boots a Redux store and every input-action reaches Redux DevTools', async () => {
    await renderApp();
    expect(within(header()).getByText('Anonymous User')).toBeTruthy();
    expect(screen.getByText('🔧 Redux DevTools')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Enter your name'), { target: { value: 'Ada' } });
    expect(within(header()).getByText('Ada')).toBeTruthy();
    expect(state().user.profile.name).toBe('Ada');

    expect(last(devtools.actions)).toEqual({
      type: 'inputActions/executeAction',
      payload: ['action/save', ['user', 'profile', 'name'], 'Ada'],
    });
  });

  test('updating the profile batches stats and a notification', async () => {
    await renderApp();
    expect(screen.getByText('No notifications yet')).toBeTruthy();
    const before = devtools.actions.length;

    click(/Update Profile/);
    // One batch is one Redux action.
    expect(devtools.actions.length).toBe(before + 1);
    expect(state().user.stats.loginCount).toBe(1);
    expect(state().user.stats.lastLogin).toBe('2026-01-15T12:00:00.000Z');
    expect(screen.getByText('Profile updated successfully!')).toBeTruthy();

    click('✓');
    expect(state().ui.notifications[0].read).toBe(true);
    expect(screen.queryByRole('button', { name: '✓' })).toBeNull();

    click(/Clear All/);
    expect(screen.getByText('No notifications yet')).toBeTruthy();
  });

  test('demo buttons set, boost and reset state', async () => {
    await renderApp();
    click(/Set Demo User/);
    expect(state().user.profile).toMatchObject({ name: 'Redux User', email: 'redux@example.com', role: 'admin' });
    expect(within(header()).getByText('Redux User')).toBeTruthy();

    click(/Boost Stats/);
    expect(within(header()).getByText(/20 tasks done/)).toBeTruthy();
    expect(state().user.stats.projectsCreated).toBe(5);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Enable notifications' }));
    expect(state().user.profile.preferences.notifications).toBe(false);

    // action/reset puts the slice back to the store's initial state.
    click(/Reset Profile/);
    expect(state().user.profile.name).toBe('');
    expect(state().user.profile.preferences.notifications).toBe(true);
    expect(within(header()).getByText('Anonymous User')).toBeTruthy();
  });
});

describe('projects', () => {
  test('the Create Project quick action creates a project and opens Projects', async () => {
    await renderApp();
    click(/Create Project/);
    expect(screen.getAllByRole('heading', { name: 'Sample Project' })).toHaveLength(1);
    expect(state().ui.activeTab).toBe('projects');
    expect(state().user.stats.projectsCreated).toBe(1);
  });

  test('create, search, bulk-update and delete projects', async () => {
    await renderApp();
    click(/Projects/);
    expect(screen.getByText('Create your first project to get started!')).toBeTruthy();

    click(/^Create Sample Project/);
    vi.advanceTimersByTime(1); // project ids come from Date.now()
    click(/^Create Sample Project/);
    expect(screen.getAllByRole('heading', { name: 'Sample Project' })).toHaveLength(2);
    expect(within(header()).getByText(/2 projects/)).toBeTruthy();
    expect(state().user.stats.projectsCreated).toBe(2);
    expect(state().ui.notifications.map((n) => n.message)).toEqual([
      'Project "Sample Project" created successfully!',
      'Project "Sample Project" created successfully!',
    ]);

    // The header search filters the list.
    fireEvent.change(screen.getByPlaceholderText('Search projects...'), { target: { value: 'nothing-matches' } });
    expect(screen.getByText('Try adjusting your filters or search query.')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Search projects...'), { target: { value: 'redux' } });
    expect(screen.getAllByRole('heading', { name: 'Sample Project' })).toHaveLength(2);

    click(/Complete All/);
    expect(state().projects.items.every((p) => p.status === 'completed' && p.progress === 100)).toBe(true);
    expect(screen.getAllByText('Progress: 100%')).toHaveLength(2);

    const card = screen.getAllByRole('heading', { name: 'Sample Project' })[0].closest('.rt-Card') as HTMLElement;
    fireEvent.click(within(card).getAllByRole('button')[0]);
    expect(state().projects.items).toHaveLength(1);
    expect(last(state().ui.notifications)?.message).toBe('Project "Sample Project" deleted');
  });
});

describe('devtools panel', () => {
  test('test actions and custom JSON actions dispatch and are logged', async () => {
    await renderApp();
    click(/^🛠️DevTools$/);
    expect(screen.getByText('0 actions logged')).toBeTruthy();

    click(/Increment Counter/);
    click(/Batch Operations/);
    expect(state().user.stats.loginCount).toBe(5);
    expect(state().user.profile.email).toBe('batch@test.com');
    expect(last(state().ui.notifications)?.message).toBe('Batch operation completed!');
    expect(screen.getByText('2 actions logged')).toBeTruthy();

    const execute = screen.getByRole('button', { name: /Execute Action/ });
    expect(execute).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByPlaceholderText(/Example:/), {
      target: { value: '["action/save", ["user", "profile", "name"], "Custom Name"]' },
    });
    fireEvent.click(execute);
    expect(state().user.profile.name).toBe('Custom Name');
    expect(screen.getByText('3 actions logged')).toBeTruthy();

    click(/Toggle Sidebar/);
    expect(screen.queryByRole('heading', { name: 'Navigation' })).toBeNull();
    expect(state().ui.sidebarOpen).toBe(false);
  });
});
