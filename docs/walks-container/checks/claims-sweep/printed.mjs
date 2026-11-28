// What each host prints for a folded window, one claim per printed line or
// part of a line, each placed on the reference where the drawing places it.
// The plugin's hover is HoverTooltip.tsx's (plugin 10.14.0) rebuilt from the
// core functions it calls; its legend and the website's figure are core's
// graph key and figureSvg text.

const SPEC = {
  engine: 'stress',
  nodeWidth: 'depth',
  colorScheme: 'grey',
  contigThickness: 3,
  countLaneWidth: 'share',
  nodeShares: true,
  liftFade: 0.6,
  width: 900,
  height: 400,
}

export const WEBSITE_SPEC = SPEC

const newHover = process.env.HOVER === 'new'

export async function printers(stack) {
  const bc = p => import(`${stack}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const folded = newHover ? await bc('foldedHover') : undefined
  const [hover, anchored, reference, against, fold, span, deletions, lift, key, keyOf, figure, data, modes, labels, pansn, pipeline, engines] = await Promise.all(
    ['hoverText', 'anchoredNodes', 'reference', 'againstReference', 'threadFold', 'referenceSpan', 'deletionEdges', 'walkHighlight', 'walkKey', 'threadKey', 'figure', 'figureData', 'layoutModes', 'graphLabels', 'pansn', 'pipeline', 'layoutEngines'].map(bc),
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
      els.set(node.id, { kind, el: kind === 'ref' ? `ref:${where}` : `${kind}:${where}:${node.length}`, span: at ? [at.start, at.end] : null })
    }
    const port = (id, strand, out) => {
      const node = nodeById.get(id)
      const e = els.get(id)
      return node && e?.kind === 'ref' ? String((strand === '-') === out ? node.stable.start : node.stable.start + node.length) : (e?.el ?? id)
    }
    const links = graph.edges.map(edge => {
      const a = port(edge.from, edge.fromStrand, true)
      const b = port(edge.to, edge.toStrand, false)
      const ends = [a, b].filter(x => /^\d+$/.test(x)).map(Number)
      const spans = [els.get(edge.from)?.span, els.get(edge.to)?.span].filter(Boolean)
      const lo = [...ends, ...spans.map(s => s[0])].reduce((a, b) => Math.min(a, b), Infinity)
      const hi = [...ends, ...spans.map(s => s[1])].reduce((a, b) => Math.max(a, b), -Infinity)
      return { kind: 'link', el: `link:${a}${edge.fromStrand ?? ''}>${b}${edge.toStrand ?? ''}`, span: lo <= hi ? [lo, hi] : null }
    })
    return { nodeById, neighbors, els, links }
  }

  const claim = (out, surface, at, scope, part, text) => {
    if (text !== undefined && text !== '') out.push({ surface, kind: at?.kind ?? 'window', el: at?.el ?? surface, span: at?.span ?? null, scope, part, text })
  }

  const lines = (graph, events, region, viaRuns, unfolded) => {
    const out = []
    const { nodeById, neighbors, els, links } = elementsOf(graph, events ?? [])
    const named = reference.referenceLabel(graph, region)
    const refText = named ?? `${region.assemblyName} ${region.refName}`
    const notLoaded = new Set((unfolded?.nodes ?? []).flatMap(n => (n.placeholder ? [n.name] : [])))
    for (const node of graph.nodes) {
      const at = els.get(node.id)
      const placeholder = hover.placeholderHoverText(node)
      const stated = fold.openBranchSpan(events ?? [], node.id) ?? span.statedReferenceSpan({ nodeId: node.id, nodeById, neighbors })
      if (placeholder) {
        claim(out, 'hover-node', at, 'site', 'placeholder', placeholder)
      } else if (newHover && graph.threadFold) {
        claim(out, 'hover-node', at, 'site', anchored.isBackbone(node) ? 'span' : 'title', folded.foldedNodeTitle(graph, node))
        const [count, ...rest] = folded.foldedNodeLines(graph, node)
        claim(out, 'hover-node', at, 'site', 'depth', count)
        for (const line of rest) claim(out, 'hover-node', at, 'site', / opposite to /.test(line) ? 'against' : / does: /.test(line) ? 'along' : 'names', line)
      } else {
        const name = hover.nodeHoverName(graph, node)
        const lengthShown = !newHover || hover.lengthStated(graph, node)
        const loc = anchored.isAnchored(node) ? { refName: pansn.panSNContig(node.stable.refName), start: node.stable.start, end: node.stable.start + node.length } : undefined
        claim(out, 'hover-node', at, 'site', 'name', name)
        claim(out, 'hover-node', at, 'site', 'length', lengthShown ? `${node.length.toLocaleString('en-US')} bp` : undefined)
        claim(out, 'hover-node', at, 'site', 'depth', `depth ${node.depth.toFixed(1)}`)
        claim(out, 'hover-node', at, 'site', 'own', loc ? `${pansn.panSNSample(node.stable.refName)} ${newHover ? hover.ownRangeText(graph, node, loc) : hover.regionLabel(loc)} (rank ${node.stable.rank})` : undefined)
        claim(out, 'hover-node', at, 'site', 'span', !anchored.isBackbone(node) && stated ? hover.replacedStretchText(refText, stated) : undefined)
        claim(out, 'hover-node', at, 'site', 'against', against.againstHoverText(graph, node.id, named ?? undefined))
        if (graph.threadFold) {
          const held = node.members?.filter(m => !notLoaded.has(m)).length
          claim(out, 'hover-node', at, 'site', 'held', lengthShown && held && held > 1 ? `${held.toLocaleString('en-US')} ${viaRuns ? 'reference nodes' : 'nodes'} folded into it` : undefined)
          for (const event of newHover ? [] : fold.eventsAtNode(events ?? [], node.id)) claim(out, 'hover-node', at, 'site', 'event', event.text)
          const threads = fold.threadsThrough(graph, node.id).sort((a, b) => b.count - a.count)
          for (const thread of threads.slice(0, 6)) claim(out, 'hover-node', at, 'window', 'thread', thread.line)
          claim(out, 'hover-node', at, 'window', 'thread', threads.length > 6 ? `and ${threads.length - 6} more threads` : undefined)
        }
      }
    }
    const printedEvents = new Set(newHover ? [] : [...graph.nodes.flatMap(n => fold.eventsAtNode(events ?? [], n.id)), ...graph.edges.flatMap(edge => fold.eventsAtLink(events ?? [], edge))])
    for (const event of newHover ? [] : (events ?? [])) {
      const inner = event.beyond === undefined ? `${event.refStart}-${event.refEnd}` : event.beyond < event.refStart ? `${event.refEnd}` : `${event.refStart}`
      const at = { kind: 'event', el: `event:${event.kind}@${inner}`, span: [event.refStart, event.refEnd] }
      claim(out, 'event-unprinted', printedEvents.has(event) ? undefined : at, 'site', event.kind, printedEvents.has(event) || newHover ? undefined : event.text)
    }
    const shown = deletions.deletionDrawing(graph, deletions.deletionEdges(graph), true).shown
    graph.edges.forEach((edge, i) => {
      const at = links[i]
      const text = hover.edgeHoverText(
        edge,
        hover.skipAt(graph, i, shown, undefined),
        id => nodeById.get(id)?.name ?? id,
        (id, strand, side) => {
          const end = nodeById.get(id)
          return end ? hover.nodeEndLabel(graph, end, strand, side) : `${id}${strand}`
        },
      )
      if (text.deletion) {
        claim(out, 'hover-link', at, 'site', 'skip', `skips ${text.deletion.bp ? `${text.deletion.bp} of ` : ''}${reference.referenceLabel(graph) ?? 'the reference'} sequence`)
        claim(out, 'hover-link', at, 'site', 'where', text.deletion.where)
      } else {
        claim(out, 'hover-link', at, 'site', 'ends', `Edge: ${text.ends}`)
        for (const event of newHover ? [] : fold.eventsAtLink(events ?? [], edge)) claim(out, 'hover-link', at, 'site', 'event', event.text)
      }
    })
    return { out, els, links }
  }

  const walkKeys = (graph, out) => {
    for (const path of graph.paths ?? []) {
      const walk = lift.walkLift(graph, [{ walk: path.name, color: { field: 'progress' } }])?.walks[0]
      const k = walk && key.walkKey(walk)
      claim(out, 'walk-key', undefined, 'window', 'scale', k?.scale)
      claim(out, 'walk-key', undefined, 'window', 'hover', k?.hover)
      claim(out, 'walk-key', undefined, 'window', 'gaps', k?.gaps)
      claim(out, 'thread-label', undefined, 'window', 'label', path.count === undefined ? undefined : keyOf.threadLabel(path, path.members?.[0] ?? path.name))
    }
  }

  // the plugin's ramp entry is left out: its interval is the drawing's own
  // ramp, which this figure of an ordered layout does not reproduce
  const graphKeyRows = (graph, layout, opts, out, surface) => {
    const rows = data.figureData(graph, layout, opts).meta.graphKey
    rows.text.forEach((text, i) => {
      const kept = !(surface === 'plugin-key' && rows.key[i] === 'ramp')
      claim(out, surface, undefined, 'window', rows.key[i], kept ? text : undefined)
      claim(out, surface, undefined, 'window', `${rows.key[i]}:strong`, kept ? rows.strong[i] : undefined)
      claim(out, surface, undefined, 'window', `${rows.key[i]}:under`, kept ? rows.under[i] : undefined)
    })
  }

  // the plugin: hover on every node and link, every thread's walk key and
  // legend row, and the graph key
  const plugin = (graph, events, region, viaRuns, unfolded) => {
    const { out } = lines(graph, events, region, viaRuns, unfolded)
    walkKeys(graph, out)
    const layout = modes.layoutModeByValue('ordered').run(graph, undefined)
    if (layout) graphKeyRows(graph, layout, {}, out, 'plugin-key')
    return out
  }

  const svgTexts = svg =>
    [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)]
      .flatMap(m => m[1].split(/<[^>]+>/))
      .map(t => t.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").trim())
      .filter(Boolean)

  // the website: the figure's text as the page shows it, each length or
  // share label it may place stated on its node or link, and the key
  const website = async (graph, region, lit) => {
    const out = []
    const { els, links } = elementsOf(graph)
    const shares = labels.labelledNodeShares(graph, true)
    const { lengths, shareOnly } = labels.sharedNodeLengths(labels.labelledNodeLengths(graph, true), shares.texts, graph.nodes)
    for (const node of graph.nodes) {
      const at = els.get(node.id)
      const bp = shareOnly.has(node.id) ? undefined : lengths.get(node.id)
      claim(out, 'label-node', at, 'site', 'length', bp === undefined ? undefined : node.lengthSpan ? labels.formatBpSpan(node.lengthSpan.least, node.lengthSpan.most) : labels.formatBp(bp))
      claim(out, 'label-node', at, 'site', 'share', shares.texts.get(node.id))
      claim(out, 'label-node', at, 'site', 'placeholder', node.placeholder ? hover.placeholderHoverText(node) : undefined)
    }
    for (const [i, text] of shares.links) claim(out, 'label-link', links[i], 'site', 'share', text)
    const names = (graph.paths ?? []).flatMap(p => [p.name, ...(p.members ?? [])])
    const focused = fold.threadLayers(graph, lit.flatMap(h => names.filter(n => n.startsWith(`${h}#`)).map(walk => ({ walk, color: { scheme: 'red' } }))))
    const { result } = await pipeline.forceLayout(graph, pipeline.engineSettingsOf(SPEC), engines.layoutEngine)
    const opts = { ...SPEC, region, walks: data.walkLayers(focused.length > 0 ? focused : undefined) }
    const printedText = new Set(svgTexts(figure.figureSvg(graph, result, opts)))
    const sited = new Set(out.map(c => c.text))
    for (const text of printedText) claim(out, sited.has(text) ? 'figure-label' : 'figure-text', undefined, 'window', 'svg', text)
    return out
  }

  return { plugin, website, elementsOf }
}
