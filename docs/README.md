# Documentation site

[Astro Starlight](https://starlight.astro.build/) site for `@input-actions/core`. Markdown content under `src/content/docs/`, React islands under `src/components/`, Pagefind search built at `astro build` time.

```sh
pnpm --filter @input-actions/docs dev      # local at http://localhost:4321/
pnpm --filter @input-actions/docs build    # static site → docs/dist/
pnpm --filter @input-actions/docs preview  # serve the built site
```

## Layout

```
docs/
├── astro.config.mjs       ← Starlight + React integration + sidebar
├── src/
│   ├── content.config.ts  ← Astro content collection (Starlight schema)
│   ├── content/docs/      ← .md / .mdx pages
│   │   ├── index.mdx              ← splash landing
│   │   ├── getting-started.mdx
│   │   └── concepts/
│   │       └── actions-as-data.mdx ← embeds <CounterDemo client:load />
│   ├── components/        ← React islands
│   │   ├── CounterDemo.tsx       ← live demo using @input-actions/core
│   │   └── CounterDemo.css
│   └── styles/custom.css  ← Starlight accent overrides
└── tsconfig.json
```

## Adding a page

Drop a `.mdx` file into `src/content/docs/`, give it `title:` frontmatter, and register it in the sidebar in `astro.config.mjs` (or rely on its auto-grouped position).

## Adding an interactive demo

1. Write a React component in `src/components/`. Import from `@input-actions/core` like any other React app — the workspace symlink makes it just-work.
2. Import it into an MDX page with the `client:load` directive so it hydrates in the browser:

   ```mdx
   import MyDemo from '../../../components/MyDemo.tsx';

   <MyDemo client:load />
   ```

3. Use Starlight's CSS custom properties (`--sl-color-bg`, `--sl-color-accent`, etc.) in component CSS so demos match the chrome's light/dark themes automatically.

## Why Starlight (not Vite + shadcn)

Decision summary: Starlight ships docs chrome (sidebar, nav, dark mode, Pagefind search) and docs components (`Card`, `Tabs`, `Aside`, `Steps`) out of the box. shadcn was redundant for static-content needs — kept only the option to add it later inside React islands if a demo grows complex enough to need Radix primitives. See conversation context for full tradeoffs.
