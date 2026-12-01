// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import rehypeBaseLinks from './plugins/rehype-base-links.mjs';

// GitHub Pages serves the site at aeftink.github.io/input-actions/.
const site = 'https://aeftink.github.io';
const base = '/input-actions';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  markdown: {
    rehypePlugins: [[rehypeBaseLinks, { base }]],
  },
  integrations: [
    react(),
    starlight({
      title: 'input-actions',
      description:
        'Stateless, data-driven state management for React. Every state change is a tuple, not a callback.',
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/aeftink/input-actions',
        },
      ],
      sidebar: [
        {
          label: 'Start here',
          items: [
            { label: 'Introduction', link: '/' },
            { label: 'Install', link: '/getting-started/' },
          ],
        },
        {
          label: 'Quickstart',
          items: [
            { label: 'Local state', link: '/quickstart/local-state/' },
            { label: 'Global state', link: '/quickstart/global-state/' },
            { label: 'Action bindings', link: '/quickstart/bindings/' },
          ],
        },
        {
          label: 'Adapters',
          items: [
            { label: 'Overview', link: '/adapters/' },
            { label: 'Redux Toolkit', link: '/adapters/redux/' },
            { label: 'Zustand', link: '/adapters/zustand/' },
            { label: 'Jotai', link: '/adapters/jotai/' },
            { label: 'thi.ng/atom', link: '/adapters/thi-ng/' },
            { label: 'MobX', link: '/adapters/mobx/' },
          ],
        },
        {
          label: 'Concepts',
          items: [
            { label: 'Actions as data', link: '/concepts/actions-as-data/' },
            { label: 'Data flow', link: '/concepts/data-flow/' },
            {
              label: 'Orthogonal concerns',
              link: '/concepts/orthogonal-concerns/',
            },
            { label: 'Action types', link: '/concepts/action-types/' },
            { label: 'Machine actions', link: '/concepts/machine-actions/' },
          ],
        },
        {
          label: 'Guides',
          items: [
            { label: 'Building a checkout flow', link: '/guides/checkout/' },
          ],
        },
        {
          label: 'Migration',
          items: [
            { label: 'Overview & pitfalls', link: '/migration/' },
            { label: 'From useState', link: '/migration/from-usestate/' },
            {
              label: 'From useReducer + Context',
              link: '/migration/from-usereducer/',
            },
          ],
        },
        {
          label: 'Testing',
          items: [
            { label: 'Overview & philosophy', link: '/testing/' },
            { label: 'Unit testing recipes', link: '/testing/unit/' },
            {
              label: 'Component testing recipes',
              link: '/testing/components/',
            },
          ],
        },
      ],
      // Customisations live in custom.css; this just registers the file.
      customCss: ['./src/styles/custom.css'],
    }),
  ],
});
