// A server page: builds actions with core's helpers on the server, then
// renders HydrateStore (a client component) straight from here.
import { createElement as h } from 'react';
import { HydrateStore, batch, save } from '@input-actions/core';
import { Banks } from '../../components/Banks.js';

async function getBanks() {
  return [
    { id: 'b1', name: 'First Server Bank' },
    { id: 'b2', name: 'Second Server Bank' },
  ];
}

export default async function HydratePage() {
  const banks = await getBanks();
  const actions = [batch(banks.map((b) => save(['banks', b.id], b)))];
  return h(HydrateStore, { actions }, h(Banks));
}
