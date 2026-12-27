import { foldGraph } from '/home/cdiesh/src/gmod/graph-fold/esm/index.js'
export function comp(nodes, tracks, N, first=1000, opt={}) {
  const f1 = foldGraph(nodes, tracks, { threshold: first, referenceRevisits:0, ...opt })
  // expand to per-walk tracks, as a W line each
  const t1 = tracks.map((t,i)=>({name:t.name, indexOfFirstBase:t.indexOfFirstBase, haplotype:t.haplotype, sequence: f1.tracks[f1.walks[i].track].sequence}))
  const n1 = f1.nodes.map(n=>({name:n.name, sequenceLength:n.sequenceLength}))
  const f2 = foldGraph(n1, t1, { threshold: N, referenceRevisits:0, ...opt })
  const d = foldGraph(nodes, tracks, { threshold: N, referenceRevisits:0, ...opt })
  return { d, f1, f2 }
}
export const key = r => r.branches.map(b=>`${b.kind}/${b.form} ${b.refStart}-${b.refEnd} +${b.insertedBp} -${b.deletedBp} x${b.haplotypes}`).sort()
export const show = (label, r) => { console.log(label); console.log('  direct :', key(r.d).join(' | ')||'none'); console.log('  1kb->N :', key(r.f2).join(' | ')||'none') }
