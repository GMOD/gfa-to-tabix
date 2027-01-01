// What each host prints for a folded window, one claim per printed line or
// part of a line, each placed on the reference where the drawing places it.
// The plugin's hover is HoverTooltip.tsx's rebuilt from the core functions it
// calls, hollowWalks.ts's hollow hover and key rows with it, and panbandage's
// lines on the events of a fold are describe.ts's, which calls the same ones; its
// legend and the website's figure are core's graph key and figureSvg text, drawn
// from a graph spec as panbandage states one.

export const websiteSpec = (region, walks) => ({
  width: 900,
  height: 400,
  data: { region: `${region.refName.split('#').at(-1)}:${region.start + 1}-${region.end}` },
  transform: [{ type: 'fold', threshold: 1000 }],
  layout: { engine: 'stress' },
  ...(walks.length > 0 ? { walks } : {}),
})

export async function printers(stack) {
  const bc = p => import(`${stack}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const text = await import(`${stack}/node_modules/@gmod/gfa-tabix/esm/text.js`)
  const [hover, folded, anchored, reference, against, fold, span, deletions, lift, key, keyOf, figure, data, modes, labels, pipeline, engines, resolve, abridgedKey] = await Promise.all(
    [
      'hoverText',
      'foldedHover',
      'anchoredNodes',
      'reference',
      'againstReference',
      'threadFold',
      'referenceSpan',
      'deletionEdges',
      'walkHighlight',
      'walkKey',
      'threadKey',
      'figure',
      'figureData',
      'layoutModes',
      'graphLabels',
      'pipeline',
      'layoutEngines',
      'grammar/resolve',
      'abridgedKey',
    ].map(bc),
  )

  // a node off the reference is keyed by the reference its carriers replace
  // where the fold states it, an open node by its breakpoint and far position,
  // as its closed twin in a wider read is by its two breakpoints, and a walk's
  // own sequence between two of its runs by its name, which names the two
  // reference nodes it joins
  const elementsOf = (graph, events = []) => {
    const nodeById = new Map(graph.nodes.map(n => [n.id, n]))
    const neighbors = span.buildNeighbors(graph)
    const els = new Map()
    for (const node of graph.nodes) {
      const at = node.replaces ?? fold.openBranchSpan(events, node.id) ?? span.nodeReferenceSpan({ nodeId: node.id, nodeById, neighbors })
      const kind = node.placeholder ? 'ph' : anchored.isBackbone(node) ? 'ref' : 'off'
      const where = node.name.startsWith('join:') ? node.name : at ? `${at.start}-${at.end}` : `?${node.name}`
      const el = kind === 'ref' ? `ref:${where}` : `${kind}:${where}:${node.length}`
      const alleles = (node.alleleLengths ?? []).map(a => a.length).toSorted((a, b) => a - b)
      els.set(node.id, { kind, el, ident: alleles.length > 0 ? `${el}|${alleles.join(',')}` : el, span: at ? [at.start, at.end] : null })
    }
    const port = (id, strand, out, key = 'el') => {
      const node = nodeById.get(id)
      const e = els.get(id)
      return node && e?.kind === 'ref' ? String((strand === '-') === out ? node.stable.start : node.stable.start + node.length) : (e?.[key] ?? id)
    }
    const links = graph.edges.map(edge => {
      const a = port(edge.from, edge.fromStrand, true)
      const b = port(edge.to, edge.toStrand, false)
      const ends = [a, b].filter(x => /^\d+$/.test(x)).map(Number)
      const spans = [els.get(edge.from)?.span, els.get(edge.to)?.span].filter(Boolean)
      const lo = [...ends, ...spans.map(s => s[0])].reduce((a, b) => Math.min(a, b), Infinity)
      const hi = [...ends, ...spans.map(s => s[1])].reduce((a, b) => Math.max(a, b), -Infinity)
      const ident = `link:${port(edge.from, edge.fromStrand, true, 'ident')}${edge.fromStrand ?? ''}>${port(edge.to, edge.toStrand, false, 'ident')}${edge.toStrand ?? ''}`
      return { kind: 'link', el: `link:${a}${edge.fromStrand ?? ''}>${b}${edge.toStrand ?? ''}`, ident, span: lo <= hi ? [lo, hi] : null }
    })
    return { nodeById, neighbors, els, links }
  }

  const claim = (out, surface, at, scope, part, value) => {
    if (value !== undefined && value !== '') out.push({ surface, kind: at?.kind ?? 'window', el: at?.el ?? surface, ident: at?.ident ?? at?.el ?? surface, span: at?.span ?? null, scope, part, text: value })
  }

  // a folded node's hover lines by what each states
  const linePart = line =>
    / haplotypes drawn$/.test(line)
      ? 'share'
      : /^[\d,]+ haplotypes?$/.test(line)
        ? 'depth'
        : /^[\d,]+ bp: [\d,]+ haplotypes?$/.test(line) || /^and [\d,]+ more lengths?$/.test(line)
          ? 'lengths'
          : / opposite to /.test(line)
            ? 'against'
            : / does: /.test(line)
              ? 'along'
              : 'names'

  // the second line of a hollow node's hover, where a Load can read its walk
  // (plugin hollowWalks.ts hollowHoverAction and loadsHere)
  const hollowAction = (node, abridged) => {
    const walk = hover.placeholderWalk(node)
    const held = walk === undefined ? undefined : abridgedKey.hollowWalkOf(abridged, walk)
    const named = abridged?.requested !== 'all' && held?.requestedAs !== undefined
    return held && (held.status === 'loadable' || (held.status === 'crowded' && !named)) ? text.hollowHoverActionText(held.haplotype, 'plugin') : undefined
  }

  // each node's and link's hover, its lines by what each states. `event` is the
  // label of a branch of the fold (labels.mjs holds it to the walk file), and a
  // link with one says neither how much it skips nor its share again
  const hovers = (graph, events = [], abridged = undefined) => {
    const { nodeById, els, links } = elementsOf(graph, events)
    const line = (scope, part, text) => (text ? [{ scope, part, text }] : [])
    const labels = lines => lines.flatMap(text => line('window', 'event', text))
    const nodes = graph.nodes.map(node => {
      const placeholder = hover.placeholderHoverText(node, abridged)
      return {
        surface: 'hover-node',
        at: els.get(node.id),
        ids: [node.id],
        lines: placeholder
          ? [...line('site', 'placeholder', placeholder), ...line('site', 'action', hollowAction(node, abridged))]
          : [
              ...line('site', anchored.isBackbone(node) ? 'span' : 'title', folded.foldedNodeTitle(graph, node)),
              ...labels(folded.nodeEventLines(graph, events, node.id)),
              ...folded.foldedNodeLines(graph, node).flatMap(text => line(linePart(text) === 'share' ? 'window' : 'site', linePart(text), text)),
            ],
      }
    })
    const shown = deletions.deletionDrawing(graph, deletions.deletionEdges(graph), true).shown
    const refName = reference.referenceLabel(graph)
    const edges = graph.edges.map((edge, i) => {
      const said = hover.edgeHoverText(
        edge,
        hover.skipAt(graph, i, shown, undefined),
        id => nodeById.get(id)?.name ?? id,
        (id, strand, side) => {
          const end = nodeById.get(id)
          return end ? hover.nodeEndLabel(graph, end, strand, side) : `${id}${strand}`
        },
      )
      const of = labels(folded.linkEventLines(graph, events, i))
      return {
        surface: 'hover-link',
        at: links[i],
        ids: [edge.from, edge.to],
        lines: [
          ...of,
          ...(said.swap
            ? [...line('site', 'swap', deletions.swapHoverText(said.swap.bp, said.swap.other, said.swap.first, refName ?? undefined)), ...line('site', 'where', said.swap.where)]
            : said.deletion
              ? [...(of.length > 0 ? [] : line('site', 'skip', deletions.deletionHoverText(said.deletion.bp, refName ?? undefined))), ...line('site', 'where', said.deletion.where)]
              : line('site', 'ends', `Edge: ${said.ends}`)),
          ...(of.length > 0 ? [] : line('window', 'share', folded.linkShareText(graph, edge))),
        ],
      }
    })
    return [...nodes, ...edges]
  }

  // what the plugin's key says of each haplotype a cut left hollow
  // (hollowWalks.ts canLoad, cannotLoad, hollowTitle; the missed note)
  const hollowRows = (abridged, out) => {
    for (const h of abridged ? abridgedKey.hollowByHaplotype(abridged) : []) {
      const at = { kind: 'hollow', el: `hollow:${h.haplotype}`, span: null }
      claim(out, 'plugin-key', at, 'site', 'hollow-title', text.hollowDetailsTitleText(h.haplotype, h.bp, h.status))
      claim(out, 'plugin-key', at, 'site', 'hollow-total', text.hollowTotalText(h.bp, h.status))
      claim(out, 'plugin-key', at, 'window', 'hollow-body', text.hollowDetailsBodyText(h.status))
    }
    claim(out, 'plugin-key', undefined, 'window', 'missed', abridged ? text.missedText(abridged, 'plugin') : undefined)
  }

  const resolved = (graph, spec) => {
    const r = resolve.resolveGraphSpec(spec, graph)
    if (!r.spec) throw new Error(`spec refused: ${JSON.stringify(r.problems).slice(0, 300)}`)
    return r.spec
  }

  const rainbow = name => ({ name, encoding: { color: { field: 'progress' } } })

  const walkKeys = (graph, out) => {
    const paths = graph.paths ?? []
    const spec = resolved(graph, { walks: paths.map(p => rainbow(p.name)) })
    const lifted = paths.length > 0 ? lift.walkLift(graph, spec)?.walks ?? [] : []
    for (const walk of lifted) {
      const k = key.walkKey(walk)
      claim(out, 'walk-key', undefined, 'window', 'scale', k?.scale)
      claim(out, 'walk-key', undefined, 'window', 'hover', k?.hover)
      claim(out, 'walk-key', undefined, 'window', 'gaps', k?.gaps)
    }
    for (const path of paths) claim(out, 'thread-label', undefined, 'window', 'label', path.count === undefined ? undefined : keyOf.threadLabel(path, path.members?.[0] ?? path.name))
  }

  // the plugin's ramp entry is left out: its interval is the drawing's own
  // ramp, which this figure of an ordered layout does not reproduce
  const graphKeyRows = (rows, out, surface) => {
    rows.text.forEach((value, i) => {
      const kept = !(surface === 'plugin-key' && rows.key[i] === 'ramp')
      claim(out, surface, undefined, 'window', rows.key[i], kept ? value : undefined)
      claim(out, surface, undefined, 'window', `${rows.key[i]}:strong`, kept ? rows.strong[i] : undefined)
      claim(out, surface, undefined, 'window', `${rows.key[i]}:under`, kept ? rows.under[i] : undefined)
    })
  }

  // the plugin: hover on every node and link, the hollow rows of its key,
  // every thread's walk key and legend row, and the graph key
  const plugin = (graph, events, region, abridged) => {
    const out = []
    for (const { surface, at, lines } of hovers(graph, events, abridged)) for (const l of lines) claim(out, surface, at, l.scope, l.part, l.text)
    hollowRows(abridged, out)
    walkKeys(graph, out)
    const layout = modes.layoutModeByValue('ordered').run(graph, region, { spec: resolved(graph, {}) })
    if (layout) graphKeyRows(data.figureData(graph, layout, { spec: {}, abridged }).meta.graphKey, out, 'plugin-key')
    return out
  }

  const svgTexts = svg =>
    [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)]
      .flatMap(m => m[1].split(/<[^>]+>/))
      .map(t => t.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").trim())
      .filter(Boolean)

  // the website: the figure's text as the page shows it, each length and
  // count of haplotypes it may place stated on its node or link, and the key, and the
  // lines of its hovers on the fold's `events`
  const website = async (graph, region, lit, abridged, events = []) => {
    const out = []
    const { els, links } = elementsOf(graph)
    for (const { surface, at, lines } of hovers(graph, events, abridged)) for (const l of lines) if (l.part === 'event') claim(out, surface, at, l.scope, l.part, l.text)
    const names = (graph.paths ?? []).flatMap(p => [p.name, ...(p.members ?? [])])
    const layers = fold.threadLayers(
      graph,
      lit.flatMap(h => names.filter(n => n.startsWith(`${h}#`)).map(walk => ({ walk, color: { scheme: 'red' } }))),
    )
    const spec = websiteSpec(region, layers.map(l => ({ name: l.walk, encoding: { color: { value: '#ff0000' } } })))
    const counted = labels.labelledHaplotypes(graph, spec.labels)
    const hap = n => (n === undefined ? undefined : `${labels.groupDigits(n)} hap.`)
    const lengths = labels.labelledNodeLengths(graph, spec.labels)
    for (const node of graph.nodes) {
      const at = els.get(node.id)
      const bp = lengths.get(node.id)
      claim(out, 'label-node', at, 'site', 'length', bp === undefined ? undefined : node.lengthSpan ? labels.formatBpSpan(node.lengthSpan.least, node.lengthSpan.most) : labels.formatBp(bp))
      claim(out, 'label-node', at, 'site', 'haplotypes', hap(counted.nodes.get(node.id)?.size))
      claim(out, 'label-node', at, 'site', 'placeholder', node.placeholder ? hover.placeholderHoverText(node, abridged, 'print') : undefined)
    }
    // one between neighbours on the reference skips nothing and has no label
    const neighbours = el => /^link:(\d+)[+-]>\1[+-]$/.test(el?.el ?? '')
    for (const [i, n] of counted.links) if (!neighbours(links[i])) claim(out, 'label-link', links[i], 'site', 'haplotypes', hap(n))
    const { result } = await pipeline.forceLayout(graph, pipeline.engineSettingsOf(spec), engines.layoutEngine)
    const printedText = new Set(svgTexts(figure.figureSvg(graph, result, { spec, abridged })))
    const sited = new Set(out.map(c => c.text))
    for (const t of printedText) claim(out, sited.has(t) ? 'figure-label' : 'figure-text', undefined, 'window', 'svg', t)
    return out
  }

  return { plugin, website, elementsOf, hovers }
}
