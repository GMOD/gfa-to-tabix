// summarize.mjs: the sweeps' results held to expected-red.tsv. Per route and
// read, each claim (surface:part) that failed, with counts on the read's edge
// and inside it and its first examples; then which expected rows came out red,
// which stayed green, and which failures nobody expected.
// usage: node summarize.mjs <out.jsonl>...
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const rows = process.argv.slice(2).flatMap(f =>
  readFileSync(f, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line)),
)
const expected = readFileSync(join(here, 'expected-red.tsv'), 'utf8')
  .split('\n')
  .filter(line => line && !line.startsWith('#'))
  .map(line => {
    const [routes, reads, claim, where, why] = line.split('\t')
    return { routes: routes.split(','), reads: reads.split(','), claim, where, why, red: 0 }
  })

const claimOf = family => /^[^|]+\|([^:]+:[^:]+)/.exec(family)?.[1] ?? family
const readOf = family => family.split('|')[0]
const failures = new Map()
const windowDiffs = new Map()
const checked = new Map()
for (const row of rows.filter(r => r.kind === 'family')) {
  const key = `${row.route}|${readOf(row.family)}|${claimOf(row.family)}`
  for (const [verdict, n] of Object.entries(row.verdicts)) {
    checked.set(key, (checked.get(key) ?? 0) + n)
    if (verdict !== 'same') {
      const table = row.scope === 'window' ? windowDiffs : failures
      const f = table.get(key) ?? { route: row.route, read: readOf(row.family), claim: claimOf(row.family), edge: 0, inside: 0, templates: new Set() }
      f[verdict.endsWith('@edge') ? 'edge' : 'inside'] += n
      f.templates.add(row.family.split(':').slice(2).join(':'))
      table.set(key, f)
    }
  }
}
const examples = new Map()
for (const row of rows.filter(r => r.kind === 'examples')) {
  const [route, read, family] = row.key.split('|')
  const key = `${route}|${read}|${claimOf(`${read}|${family}`)}`
  examples.set(key, [...(examples.get(key) ?? []), ...row.rows].slice(0, 4))
}
const expectation = (f, inside) =>
  expected.find(e => e.routes.includes(f.route) && e.reads.includes(f.read) && e.claim === f.claim && (e.where === 'any' || !inside))
const surprises = []
for (const [key, f] of failures) {
  const atEdge = expectation(f, false)
  const within = expectation(f, true)
  if (atEdge) atEdge.red += f.edge
  if (within) within.red += f.inside
  const unexpected = { edge: atEdge ? 0 : f.edge, inside: within ? 0 : f.inside }
  if (unexpected.edge + unexpected.inside > 0) surprises.push({ key, ...unexpected })
}
const show = (key, f) => ({ key, edge: f.edge, inside: f.inside, of: checked.get(key), templates: [...f.templates].slice(0, 4), examples: examples.get(key) ?? [] })
const unlisted = new Map()
for (const row of rows.filter(r => r.kind === 'unlisted')) {
  const u = unlisted.get(row.template) ?? { count: 0, example: row.example }
  u.count += row.count
  unlisted.set(row.template, u)
}
const routes = {}
for (const row of rows.filter(r => r.kind === 'route')) {
  const t = (routes[row.route] ??= { read: 0, refused: 0, errors: 0, wideRefused: 0, deepRefused: 0, claims: 0 })
  for (const k of Object.keys(t)) t[k] += row[k]
}
const windows = rows.filter(r => r.kind === 'window')
const report = {
  windows: windows.length,
  byKind: windows.reduce((t, w) => ({ ...t, [w.windowKind]: (t[w.windowKind] ?? 0) + 1 }), {}),
  routes,
  expectedRed: expected.map(e => ({ routes: e.routes.join(','), reads: e.reads.join(','), claim: e.claim, where: e.where, red: e.red })),
  failures: [...failures].map(([key, f]) => show(key, f)),
  surprises,
  windowScoped: [...windowDiffs].map(([key, f]) => ({ key, differs: f.edge + f.inside, of: checked.get(key), templates: [...f.templates].slice(0, 3) })),
  unlisted: [...unlisted].map(([template, u]) => ({ template, ...u })),
}
console.log(JSON.stringify(report, null, 1))
