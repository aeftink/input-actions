# Documentation site (placeholder)

This workspace will hold the `input-actions` documentation site. The framework is **not yet chosen** — current candidates:

- **Vitepress** — lightweight, markdown-first, Vite-based. Matches the rest of the monorepo's tooling. Default pick when work starts.
- **Astro Starlight** — markdown-first, more component-flexible. Static-site oriented.
- **Docusaurus** — heavier; more dynamic features. Probably overkill.

The placeholder `package.json` exists so the workspace recognizes this as a package. When a framework is picked, replace the stub `build` / `dev` scripts.

Source content (until the site exists) lives in:

- `../packages/input-actions/README.md` — full API reference.
- `../decisions/` — ADRs for non-obvious design choices.
- `../CLAUDE.md` — operational hand-off (intended for future Claude sessions, but human-readable).
- `../examples/*/README.md` — per-example notes.
