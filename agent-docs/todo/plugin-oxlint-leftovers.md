---
name: plugin-oxlint-leftovers
description: The plugin lints with oxlint since 61457cca and TypeScript 7.1.1-rc is its only TypeScript; display-kit's messages still name an eslint disable comment that fails there, and one probe keeps addTrackConf
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# After the plugin's move to oxlint

- @jbrowse/display-kit's conformance messages tell the reader to write
  `// eslint-disable-next-line no-restricted-syntax`. In the plugin the rule
  is `local/no-restricted-syntax` (oxlint reserves the `eslint` prefix), so
  that comment silences nothing and lint fails on it as unused. Either the
  messages name the rule generically in display-kit (jbrowse-components), or
  the plugin's rule takes a name the messages can share
- `scripts/host-compat-probe.mjs` keeps `session.addTrackConf` under a
  disable comment; beta.20 serves `addSessionTrackConf`, which is the cleaner
  call once host-compat has run on it
- Rules oxlint lacks against the old eslint set: `react/no-deprecated`,
  `spaced-comment`, react-hooks' compiler-only `config` and `gating` checks;
  `semi` is oxfmt's and `no-octal` is a syntax error in modules
