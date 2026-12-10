---
name: plugin-typescript-7
description: The plugin stays on TypeScript 6.0.3 because typescript-eslint 8.75.0, and its 8.75.1 canary, require typescript <6.1.0; move when a release accepts 7
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# The plugin's TypeScript 7 move waits on typescript-eslint

- Every other repo in the stack is on TypeScript 7 or tsrs. The plugin
  typechecks with `typescript7` already; only its eslint run needs the 6.x
  `typescript` package
- On 9 December its pre-push hook crashed in that eslint run on the laptop
  (`TypeError: Cannot read properties of undefined (reading 'flags')` inside
  typescript 6.0.3) while the same lint passed on ada and in CI; 11.5.0 was
  pushed with `--no-verify`. Reinstall the laptop checkout's node_modules
  before trusting the hook again
