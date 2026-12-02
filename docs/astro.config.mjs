// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { createStarlightTypeDocPlugin } from 'starlight-typedoc';
import rehypeBaseLinks from './plugins/rehype-base-links.mjs';

// GitHub Pages serves the site at aeftink.github.io/input-actions/.
const site = 'https://aeftink.github.io';
const base = '/input-actions';

// API reference, generated from each package's source and TSDoc at build
// time into src/content/docs/api/ (gitignored). One instance per entry point,
// so each gets its own sidebar group and flat URLs.
const apiPackages = [
  { slug: 'core', label: '@input-actions/core', entry: 'core/src/index.ts' },
  { slug: 'core-adapter', label: '@input-actions/core/adapter', entry: 'core/src/adapter.ts' },
  { slug: 'redux', label: '@input-actions/redux', entry: 'redux/src/index.ts' },
  { slug: 'zustand', label: '@input-actions/zustand', entry: 'zustand/src/index.ts' },
  { slug: 'jotai', label: '@input-actions/jotai', entry: 'jotai/src/index.ts' },
  { slug: 'mobx', label: '@input-actions/mobx', entry: 'mobx/src/index.ts' },
  { slug: 'thi-ng', label: '@input-actions/thi-ng', entry: 'thi-ng/src/index.ts' },
  { slug: 'timers', label: '@input-actions/timers', entry: 'timers/src/index.ts' },
  { slug: 'timers-testing', label: '@input-actions/timers/testing', entry: 'timers/src/testing.ts' },
].map((pkg) => {
  const [plugin, sidebarGroup] = createStarlightTypeDocPlugin();
  return {
    plugin: plugin({
      entryPoints: [`../packages/${pkg.entry}`],
      tsconfig: `../packages/${pkg.entry.split('/')[0]}/tsconfig.json`,
      output: `api/${pkg.slug}`,
      sidebar: { label: pkg.label, collapsed: true },
      typeDoc: {
        name: pkg.label,
        excludePrivate: true,
        // Source links point at main, not the commit that was built.
        gitRevision: 'main',
        excludeInternal: true,
        // Parameters and interface fields as tables rather than lists.
        parametersFormat: 'table',
        interfacePropertiesFormat: 'table',
      },
    }),
    sidebarGroup,
  };
});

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
      plugins: apiPackages.map((p) => p.plugin),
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
            { label: 'Examples', link: '/examples/' },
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
            { label: 'TypeScript setup', link: '/guides/typescript/' },
            { label: 'Next.js and SSR', link: '/guides/nextjs/' },
            { label: 'React Native', link: '/guides/react-native/' },
          ],
        },
        {
          label: 'Packages',
          items: [
            { label: 'Timers', link: '/packages/timers/' },
            { label: 'Lint plugin', link: '/packages/eslint-plugin/' },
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
          label: 'API reference',
          collapsed: true,
          items: [
            { label: 'Overview', link: '/api/' },
            ...apiPackages.map((p) => p.sidebarGroup),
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
