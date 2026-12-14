---
name: plugin-hover-and-paint-faults
description: Small hover and paint faults in the JBrowse graph plugin and bandage-core: the hover band runs through the graph pane, the reference strip ignores a region's refName in multi-region views, the tooltip's corner move has edge cases, a selected node is redrawn over its arrowheads, and node hovers lead with GFA segment ids.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer, bandage-core, panbandage
---

# Plugin hover and paint faults

Most were found by the technical and user-view Fable reviews of 26 November.

## The hover band crosses the graph pane

- The grey band a hover lights across the linear view runs down through the
  graph pane too (`cfh-inside-3-after`, x 471-812, in
  `~/src/walks8-evidence/sessions-20261126/plugin-runs-pairs/cfh-line/`),
  covering the 2.5 kb link and part of a blue node; the same in plugin
  10.12.0
- The layout is not ruler-locked, so a band there says nothing true about
  what it covers; stop it at the top of the graph pane

## The strip in a multi-region linear view

- The reference strip lays one linear frame across the whole pane and ignores
  a node's `stable.refName`: `host.ts` around line 81 maps bp to x with one
  frame; `beyond` is on the window's own sequence (`threadFold.ts` around
  149). A hover box or strip block can sit over the neighbouring region
- Check with a linear view showing two regions of different sequences, and
  box only on the region the span lies in

## Tooltip corner edge cases (plugin c16f451a)

- The tooltip moves to the bottom-left corner when it would cover the hovered
  node, but a node spanning the bottom of the pane, or a tooltip wider or
  taller than a small pane, is covered in either corner
- The effect's dependencies omit the tooltip's content, so text that grows
  while the same node stays hovered is not re-measured
- `hoveredNodeScreenBox` is the polyline's bounding box, so a curved node can
  move the tooltip without being under it
- Walk-row labels sit in the bottom-left corner
- Only the shots prove the move; jsdom cannot measure it

## A selected node hides its arrowheads (bandage-core)

- Since the hover outline (bandage-core a71ed61), a selected node with a
  strip span is redrawn on the hover layer (`paintHover`,
  `Canvas2DRenderer.ts` around 274), over the arrowheads and skip curves the
  base canvas drew on top of it
- Redraw only the casing on the hover layer, or redraw the marks that sit on
  the node after it

## Node hovers name segment ids

- The plugin's hover on an unfolded graph (`HoverTooltip.tsx`) opens with
  the node's name and its GFA segment ids (8469182~8470855); panbandage's
  hovers show raw ids and full `GRCh38#0#chr7` names (core `hoverText.ts`,
  panbandage `describe.ts`)
- "and 1 more haplotype" after 8 names, and a one-base range written
  "157,774,279-157,774,279", seen on the plugin's rGFA hovers in the 6
  December hosted audit (`~/src/walks8-evidence/hosted-audit-20261206/`)
- Decide what a user needs as the title (the gene, the GRCh38 stretch, the
  length); segment ids may stay in the node details widget for someone
  matching the GFA
