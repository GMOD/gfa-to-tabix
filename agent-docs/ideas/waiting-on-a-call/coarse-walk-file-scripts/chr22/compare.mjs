// what must be equal between two folds: all but the bp and the sites the fold hides
export function shown(r) {
  if (!r.folded) return { folded: false, reason: r.reason }
  return { folded: true, haplotypes: r.haplotypes, nodes: r.nodes, branches: r.branches,
    tracks: r.tracks.map(({ variation, ...t }) => t),
    walks: r.walks.map(w => ({ name: w.name, count: w.count, track: w.track, originalBp: w.originalBp, foldedBp: w.foldedBp, outerBp: w.outerBp, lengthOnlyBp: w.lengthOnlyBp, clippedBp: w.clippedBp })) }
}
