// which stretches of canFam4 each dog reads the other way at chr15:17.12 Mb, and what the drawing makes of them
import { createRequire } from 'node:module'
const stack = process.argv[2]
const gt = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/index.js`)
const { foldThreadRuns } = await import(`${stack}/node_modules/@jbrowse/bandage-core/dist/threadFoldRuns.js`)
const { turnedStretches } = await import(`${stack}/node_modules/@jbrowse/bandage-core/dist/turnedStretches.js`)
const f = new gt.WalkFile({ walksUrl: 'https://jbrowse.org/demos/dog_pangenome/dog-canfam4-mc.canFam4.walks.gz' })
const { abridged, ...runs } = await f.getRunsForRange('canFam4#0#chr15', 17111445, 17164246, { context: gt.CUT_PRESETS.browser.context, contained: true })
const { walks: w, stretches: s } = runs
const by = new Map()
for (let n = 1; n < w.names.length; n++) {
  const r = []
  for (let k = w.offsets[n]; k < w.offsets[n + 1]; k++) {
    const [a, b, g] = [s.starts[k], s.starts[k] + s.bp[k], s.against[k] ? '-' : '+'], own = Math.round(s.offBefore[k])
    const l = r.at(-1)
    if (l && l[2] === g && own < 300 && Math.abs(g === '+' ? a - l[1] : l[0] - b) < 300) { l[0] = Math.min(l[0], a); l[1] = Math.max(l[1], b) } else r.push([a, b, g, own])
  }
  const t = r.filter(x => x[1] - x[0] > 300).map(([a, b, g, o]) => `${g}${a - 17e6}-${b - 17e6}${o > 300 ? `(own ${o})` : ''}`).join(' ')
  by.set(t, [...(by.get(t) ?? []), w.names[n].split('#').slice(0, 2).join('#')])
}
for (const [t, n] of [...by].sort((a, b) => b[1].length - a[1].length)) console.log(n.length, t, n.slice(0, 2).join(' '))
const fold = foldThreadRuns(runs, 472, { ownRuns: gt.ownRuns(runs) })
console.log(JSON.stringify(turnedStretches(fold.graph)), JSON.stringify(fold.graph.edges.filter(e => e.inversion).map(e => e.inversion)).slice(0, 900))
console.log(fold.events.filter(e => /inver/.test(e.kind + e.form + e.label)).map(e => [e.label, e.refStart, e.refEnd].join(' ')).join('\n'))
