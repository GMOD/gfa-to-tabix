// reads.mjs: a window as each host reads it off a walk file, before its fold. `more` is what a read asks for beside the
// host's own options, as another context or the walks to read in full
export async function hostReads(stack, file, gt) {
  const core = p => import(`${stack}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const [{ loadGraph }, { GBZ_CUT_DEFAULTS }] = await Promise.all(['pipeline', 'gbzWindow'].map(core))
  const { context } = gt.CUT_PRESETS.browser
  const { stepBudget, byteBudget, departureByteBudget } = gt.WALK_BUDGETS
  return {
    // the plugin's walkReader.runs, `runs` alone and what it left hollow
    pluginRuns: async (w, more) => {
      const { abridged, ...runs } = await file.getRunsForRange(w.refName, w.start, w.end, { context, contained: true, byteBudget, departureByteBudget, ...more })
      return { runs, abridged }
    },
    // its walkReader.subgraph, for a window whose runs it can't fold
    pluginCut: async (w, more) => {
      const { graph, kept, fragments, departures, abridged } = await file.getCutForRange(w.refName, w.start, w.end, {
        ...gt.CUT_PRESETS.browser,
        stepBudget,
        byteBudget,
        links: 'walked',
        keep: gt.walksKept(undefined, w.refName),
        ...more,
      })
      return { unfolded: loadGraph(graph.tables(kept, fragments, departures), 'w'), abridged }
    },
    // panbandage's walk file read (walkFiles.ts walkCutOptions)
    panbandageCut: async (w, more) => {
      const { tables, abridged } = await file.getGraphForRange(w.refName, w.start, w.end, { ...gt.CUT_PRESETS.browser, unabridgedNodeLimit: GBZ_CUT_DEFAULTS.limit, ...more })
      return { unfolded: loadGraph(tables, `${w.refName}:${w.start}-${w.end}`), abridged }
    },
  }
}
