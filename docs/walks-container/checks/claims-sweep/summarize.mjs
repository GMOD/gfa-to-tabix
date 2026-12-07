// summarize.mjs: the sweeps' results held to expected-red.tsv. Per route and
// read, each claim (surface:part) that failed, with counts on the read's edge
// and inside it and its first examples; then which expected rows came out red,
// which stayed green, and which failures nobody expected.
// usage: node summarize.mjs <out.jsonl>...
import { readFileSync } from 'node:fs'

import { claimOf, expectation as expectedRow, readExpected } from './expected.mjs'

const rows = process.argv.slice(2).flatMap(f =>
  readFileSync(f, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line)),
)
const expected = readExpected()

const readOf = family => family.split('|')[0]
const failures = new Map()
const windowDiffs = new Map()
const checked = new Map()
for (const row of rows.filter(r => r.kind === 'family')) {
  const key = `${row.route}|${readOf(row.family)}|${claimOf(row.family)}`
  for (const [verdict, n] of Object.entries(row.verdicts)) {
    checked.set(key, (checked.get(key) ?? 0) + n)
    if (verdict !== 'same' && verdict !== 'unheld') {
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
const expectation = (f, inside) => expectedRow(expected, f, inside)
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
  const t = (routes[row.route] ??= { read: 0, refused: 0, errors: 0, wideRefused: 0, deepRefused: 0, fullRefused: 0, hollowReads: 0, claims: 0 })
  for (const k of Object.keys(t)) t[k] += row[k] ?? 0
}
const windows = rows.filter(r => r.kind === 'window')
// the checks held to the walk rows, each with its first failures
const held = {}
for (const row of rows.filter(r => r.kind === 'tally')) {
  for (const k of ['printedLengths', 'siteLengths', 'hollowBp']) {
    const h = (held[k] ??= { checked: 0, wrong: 0, examples: [] })
    h.checked += row[k]?.checked ?? 0
    h.wrong += row[k]?.wrong ?? 0
  }
}
for (const [kind, k] of [['printed-length', 'printedLengths'], ['site-length', 'siteLengths'], ['hollow-bp', 'hollowBp']]) {
  for (const row of rows.filter(r => r.kind === kind)) if (held[k] && held[k].examples.length < 6) held[k].examples.push({ id: row.id, wrong: row.wrong.slice(0, 2) })
}
const report = {
  windows: windows.length,
  byKind: windows.reduce((t, w) => ({ ...t, [w.windowKind]: (t[w.windowKind] ?? 0) + 1 }), {}),
  routes,
  held,
  expectedRed: expected.map(e => ({ routes: e.routes.join(','), reads: e.reads.join(','), claim: e.claim, where: e.where, red: e.red })),
  failures: [...failures].map(([key, f]) => show(key, f)),
  surprises,
  windowScoped: [...windowDiffs].map(([key, f]) => ({ key, differs: f.edge + f.inside, of: checked.get(key), templates: [...f.templates].slice(0, 3) })),
  unlisted: [...unlisted].map(([template, u]) => ({ template, ...u })),
}
console.log(JSON.stringify(report, null, 1))
