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
      const [routes, reads, claim, where, why, template] = line.split('\t')
      return { routes: routes.split(','), reads: reads.split(','), claim, where, why, template: template || undefined, red: 0 }
    })

// expected-lost.tsv: the reads a host refuses or fails short of its stated
// limit, each by route, window, read and the start of its reason, with why
export const readExpectedLost = () =>
  readFileSync(join(here, 'expected-lost.tsv'), 'utf8')
    .split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [routes, window, reads, reason, why] = line.split('\t')
      return { routes: routes.split(','), window, reads: reads.split(','), reason, why }
    })

// the row expecting a failure of `claim` (surface:part) on `route`'s `read`,
// on the read's edge or, with `inside`, anywhere, and of the string's
// `template` where the row names one
export const expectation = (expected, { route, read, claim, template }, inside) =>
  expected.find(e => e.routes.includes(route) && e.reads.includes(read) && e.claim === claim && (e.where === 'any' || !inside) && (e.template === undefined || e.template === template))

export const claimOf = family => /^[^|]+\|([^:]+:[^:]+)/.exec(family)?.[1] ?? family
export const templateOf = family => /^[^|]+\|[^:]+:[^:]+:(.*)$/.exec(family)?.[1]
