// rawPasses.mjs: each haplotype's passes over GRCh38 counted off its own raw steps
import { STRUCTURAL_BP } from './hubsTruth.mjs'

// each haplotype's passes over the window counted off its own steps, in a
// read of the window with no budget and every walk unabridged, never from
// the reader's `passes`: a pass runs along GRCh38 one way round, any
// sequence of its own between its steps on it, and ends where the walk
// turns round, steps back along GRCh38, skips STRUCTURAL_BP of it or more,
// or leaves the read and comes back; `unread` where the read did not load a
// step of it
export async function rawPasses(file, refName, window) {
  const cut = await file.getCutForRange(refName, window.start, window.end, { links: 'none', unabridged: 'all', stepBudget: Infinity, byteBudget: Infinity, departureByteBudget: Infinity })
  const length = id => {
    const n = cut.graph.nodes.get(id)
    return n ? n.end - n.start : 0
  }
  const byPath = Map.groupBy(cut.fragments, f => f.name)
  const passes = new Map()
  for (const [path, fragments] of byPath) {
    const h = path.split('#').slice(0, 2).join('#')
    const out = passes.get(h) ?? []
    passes.set(h, out)
    let open
    let reach
    for (const f of fragments.toSorted((a, b) => a.hapStart - b.hapStart)) {
      if (f.hapStart !== reach) open = undefined
      reach = f.hapEnd
      for (let i = 0; i < f.ids.length; i++) {
        const lo = f.refStarts[i]
        if (!Number.isNaN(lo)) {
          const hi = lo + length(f.ids[i])
          const against = f.against[i] === 1
          const skipped = open ? (against ? open.last - hi : lo - open.last) : Number.NaN
          if (open && open.against === against && skipped >= 0 && skipped < STRUCTURAL_BP) {
            open.lo = Math.min(open.lo, lo)
            open.hi = Math.max(open.hi, hi)
          } else {
            open = { path, against, lo, hi }
            out.push(open)
          }
          open.last = against ? lo : hi
        }
      }
      if ((f.unloadedSteps ?? 0) > 0) out.push({ path, unread: true, lo: window.start, hi: window.end })
    }
  }
  return passes
}
