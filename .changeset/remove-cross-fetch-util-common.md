---
'@flatfile/util-common': patch
---

Remove the `cross-fetch` dependency in favor of the native `fetch` global (Node.js >= 18), which removes the vulnerable `node-fetch` transitive dependency (CVE-2026-146588) from `@flatfile/util-common`.
