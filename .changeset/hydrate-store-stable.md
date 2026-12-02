---
"@input-actions/core": minor
---

`HydrateStore` is no longer beta. Its App Router behaviour is confirmed against the published packages: a server page can build actions with core's helpers and render `HydrateStore`, under a client provider rendered from a server layout. The data is in the server HTML, the page hydrates without warnings, and client-side navigation to the page fills the store.
