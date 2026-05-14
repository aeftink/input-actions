// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';

export default defineConfig({
  integrations: [
    react(),
    starlight({
      title: 'input-actions',
      description:
        'Stateless, data-driven state management for React. Every state change is a tuple, not a callback.',
      social: {
        github: 'https://github.com/your-org/input-actions',
      },
      sidebar: [
        {
          label: 'Start here',
          items: [
            { label: 'Introduction', link: '/' },
            { label: 'Getting started', link: '/getting-started/' },
          ],
        },
        {
          label: 'Concepts',
          items: [
            { label: 'Actions as data', link: '/concepts/actions-as-data/' },
          ],
        },
      ],
      // Customisations live in custom.css; this just registers the file.
      customCss: ['./src/styles/custom.css'],
    }),
  ],
});
