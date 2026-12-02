// A server layout rendering a client provider, passing only plain data.
import { createElement as h } from 'react';
import { Providers } from '../../components/Providers.js';

export default function HydrateLayout({ children }) {
  return h(Providers, { initialData: { user: 'walter' } }, children);
}
