import { createElement as h } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createSimpleStore, StoreProvider, useDispatch, useLocalActions, useStore } from '@input-actions/core';
import { __advanceForTest, __resetForTest } from '@input-actions/timers/testing';
import { useTimeAgo } from '@input-actions/timers';

function Counter() {
  const count = useStore((s) => s.count);
  const dispatch = useDispatch();
  return h('button', { onClick: () => dispatch(['action/increment', ['count']]) }, `count: ${count}`);
}

function Local() {
  const { state, dispatch } = useLocalActions({ on: false });
  return h('button', { onClick: () => dispatch(['action/toggle', ['on']]) }, `on: ${state.on}`);
}

function Ago({ at }) {
  return h('span', null, useTimeAgo(at));
}

test('StoreProvider, useStore and useDispatch', () => {
  render(h(StoreProvider, { store: createSimpleStore({ count: 0 }) }, h(Counter)));
  fireEvent.click(screen.getByText('count: 0'));
  expect(screen.getByText('count: 1')).toBeTruthy();
});

test('useLocalActions', () => {
  render(h(Local));
  fireEvent.click(screen.getByText('on: false'));
  expect(screen.getByText('on: true')).toBeTruthy();
});

test('timers and the testing entry point', () => {
  __resetForTest();
  const now = Date.now();
  render(h(Ago, { at: now }));
  act(() => __advanceForTest(now + 5 * 60_000));
  expect(screen.getByText('5m ago')).toBeTruthy();
  __resetForTest();
});
