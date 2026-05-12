---
id: 0000
title: Decision log format
status: accepted
date: 2026-05-06
supersedes: []
superseded_by: null
tags: [meta]
---

## Context

We need a durable record of architecture decisions so future work can see what was chosen, why, and what was considered and rejected. CLAUDE.md captures operational hand-off but not decision history.

## Decision

Use sequentially-numbered ADR files in `/decisions/`. Each file is a single decision. The README is an index, not a decision itself.

## Rationale

- **Sequential numbering** (not dates) — IDs stay stable when referenced from code or other decisions, files sort by decision order.
- **Frontmatter** carries machine-readable metadata: id, title, status, date, supersedes/superseded_by, tags. The body is human-facing prose.
- **Status transitions, never edits** — accepted decisions are immutable. To change one, add a new decision with `supersedes: [NNNN]` and flip the old one to `superseded`. Preserves history.
- **Happy path detailed, rejected paths terse** — rejected alternatives are 1–3 line bullets. If a rejected path needs more, promote it to its own decision file with status `rejected`.
- **Decisions, not designs** — *what does this module do* belongs in `docs/`. *Why we picked X over Y* belongs here.
- **One decision per file** — fine-grained enough that supersession is meaningful, coarse enough that a reader can hold each one in their head.
- **Cross-link by ID** — `See [0003](0003-clearing-account-for-wallet-passthrough.md)` rather than rewriting context.

## File shape

```markdown
---
id: NNNN
title: Title in sentence case
status: proposed | accepted | superseded | rejected
date: YYYY-MM-DD
supersedes: []           # IDs this replaces
superseded_by: null      # set when this is later replaced
tags: [topic, topic]
---

## Context
2–5 sentences. What forced the decision, what constraints applied.

## Decision
1–3 sentences. The chosen path, stated as a directive.

## Rationale
The meat. Bullets or short paragraphs covering why this wins. Sub-decisions
inside the chosen path get their own `### Sub-decision: …` headings if they
are load-bearing.

## Rejected alternatives
- **Option name** — 1–3 lines. Why it lost.

## Consequences
What this enables, what it constrains, what follow-up decisions it forces.
```

## Rejected alternatives

- **Date-prefixed filenames (`2026-05-06-…`)** — sortable but IDs become unstable and ugly when referenced from code.
- **Topic folders (`decisions/ledger/…`)** — scales better past ~50 decisions but adds navigation friction now. Reorganise if/when the flat layout gets unwieldy.
- **Inline ADRs in commit messages or PR descriptions** — git history rots and isn't easy to skim. Decisions need a single browseable home.

## Consequences

- New decisions append; old ones stay frozen. The log is the source of truth for the *why*.
- CLAUDE.md remains the operational hand-off (current state, conventions, file map). It should reference decisions by ID, not duplicate their reasoning.
- When a code review surfaces "why is it like this?", the answer is a decision file, not a Slack thread.
