// expected-red.tsv: the claims expected to differ between reads, each with
// why the printed text is still true, and which failure a row covers
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export const readExpected = () =>
  readFileSync(join(here, 'expected-red.tsv'), 'utf8')
    .split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [routes, reads, claim, where, why] = line.split('\t')
      return { routes: routes.split(','), reads: reads.split(','), claim, where, why, red: 0 }
    })

// the row expecting a failure of `claim` (surface:part) on `route`'s `read`,
// on the read's edge or, with `inside`, anywhere
export const expectation = (expected, { route, read, claim }, inside) =>
  expected.find(e => e.routes.includes(route) && e.reads.includes(read) && e.claim === claim && (e.where === 'any' || !inside))

export const claimOf = family => /^[^|]+\|([^:]+:[^:]+)/.exec(family)?.[1] ?? family
