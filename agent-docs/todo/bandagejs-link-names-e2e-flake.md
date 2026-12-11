---
name: bandagejs-link-names-e2e-flake
description: panbandage's e2e "an assembly a link names goes to every graph of its sample once ticked" failed once in release-2's full run on core 17.0.0 and passed in a 3× repeat and two later full runs; a flake to make deterministic.
metadata:
  repo: panbandage
---

# A flaky link-names e2e test in panbandage

- The test, now at `test/e2e/genes.spec.ts:740`, failed at what was then line 591 with an `expect(locator).toHaveCount` failure, in
  `ada:~/work/walks8-gates/agents/release-2/logs/out-bjrel.txt` (b8578c87,
  core 17.0.0). The same suite on the release candidate passed 265 of 265.
- On 30 November it passed three times alone and in two full runs (265 of 265)
  at the same commit, so it races rather than tracks the release.
- Find what the count waits on and wait for that, not a count.
