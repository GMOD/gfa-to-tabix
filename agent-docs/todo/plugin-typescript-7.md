---
name: plugin-typescript-7
description: The plugin typechecks with tsrs 7.1.0-rc.2 (TypeScript 7.1); its typescript package stays on 6.0.3 for typescript-eslint alone, which throws on 7.x; drop it when typescript-eslint accepts 7 or the lint moves to oxlint
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# The plugin's last TypeScript 6 package waits on typescript-eslint

- Since 4f040f7f `typecheck` and `typecheck:tests` run tsrs, as
  jbrowse-components does, and `typescript7` (7.1.1-rc) serves autogen's API.
  The `typescript` package stays on 6.0.3 because typescript-eslint 8.75.0
  throws "typescript-eslint does not support TS 7.0" when it loads beside 7.x
- The other way out is oxlint `--type-aware`, which the rest of the stack
  uses, but the plugin's lint carries @jbrowse/display-kit's conformance rules
  as `no-restricted-syntax` selectors, which oxlint does not run; moving needs
  those rules in a form oxlint reads
