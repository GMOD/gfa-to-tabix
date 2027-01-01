// hubsPage.mjs: jb2hubs' pangenome region box rendered for one read, as every
// string it shows or speaks. The box's own components (PangenomeRegionBox.tsx,
// PangenomeMap.tsx, PangenomeGraph.tsx), bundled from the checkout's src with
// esbuild and rendered by react-dom/server, answer the window through the
// page's regionAnswer and draw it through the layout worker's own drawGraph.
// Stubbed, as a server render has no browser:
//   lib/swr.ts                  hands the box the answer and the drawing
//   hooks/useUrlState.ts        asks the window
//   pangenomeWalkFormsClient.ts the walk forms the sweep's forms route read,
//                               so the strings are of the read it checks
//   hubtools/hubPath            a workspace package outside website/src; it
//                               names only a GenArk hub's config url
//   PangenomeLanesFold.tsx      itself, noting what lanes the page gives it,
//                               which it draws in a frame of their own
// Collected, each sentence apart: the text of each element (strong, em, b, i
// and code joined into their parent's), its title, aria-label, alt and
// placeholder, each with its place (tag, first class and a change mark's kind,
// aria-live or role), the text and title of the drawing's SVG, and the heading
// of each lane that the fold frames, off the frame's url (LANE). Left out:
// the question form above the answer (div.ui-form), which names no read. Not
// rendered: a clicked row, the loading states ("Reading…", "Cutting … of the
// graph…", "Redrawing…"), the box's error line, a drawing's timeout, and the
// callset sidecar's answer where the walk forms are past their budget.
import { createReadStream, existsSync, mkdtempSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { loopGenes } from './loopGenes.mjs'
import { unnamedRow } from './animals.mjs'
import { LANE, ROW_PLACES } from './template.mjs'

const STUBS = {
  swr: `export const LIVE_QUERY = {}
export function useSWRImmutable(key) { return globalThis.claimsPage.swr(key) }`,
  urlState: `export function useUrlState(_key, fallback) { return [globalThis.claimsPage.asked ?? fallback, () => {}] }`,
  walkForms: `export const walkForms = request => globalThis.claimsPage.walkForms(request)`,
  hubPath: `export const hubPath = () => undefined`,
  lanesFold: `import { createElement } from 'react'
import Fold from './PangenomeLanesFold.tsx'
export default function LanesFold(props) { globalThis.claimsPage.fold = props; return createElement(Fold, props) }`,
}
const STUBBED = [
  [/\/lib\/swr\.ts$/, 'swr'],
  [/\/hooks\/useUrlState\.ts$/, 'urlState'],
  [/\/pangenomeWalkFormsClient\.ts$/, 'walkForms'],
  [/^hubtools\/hubPath$/, 'hubPath'],
  [/\/PangenomeLanesFold\.tsx$/, 'lanesFold'],
]

const esbuildIn = dir => {
  const linked = existsSync(join(dir, 'node_modules')) ? [join(realpathSync(join(dir, 'node_modules')), '../../node_modules/.pnpm')] : []
  const pnpm = [join(dir, 'node_modules/.pnpm'), join(dir, '../node_modules/.pnpm'), ...linked].flatMap(p => {
    const found = existsSync(p) ? readdirSync(p).find(n => n.startsWith('esbuild@')) : undefined
    return found ? [join(p, found, 'node_modules/esbuild/package.json')] : []
  })
  const resolves = from => {
    try {
      createRequire(from).resolve('esbuild')
      return true
    } catch {
      return false
    }
  }
  return createRequire([join(dir, 'package.json'), ...pnpm].find(resolves) ?? join(dir, 'package.json'))('esbuild')
}

async function bundle(dir) {
  const esbuild = esbuildIn(dir)
  const out = join(mkdtempSync(join(tmpdir(), 'hubs-page-')), 'page.mjs')
  await esbuild.build({
    stdin: {
      contents: `export { default as PangenomeRegionBox } from './PangenomeRegionBox.tsx'
export { regionAnswer } from './pangenomeAnswer.ts'
export { pangenomeExamples } from './pangenomeExamples.ts'
export { PANGENOME_DATASETS } from './pangenomeDataset.ts'
export { walkFile } from './pangenomeWalkCut.ts'
export { formatRegion } from './pangenomeRegion.ts'
export { countedChanges } from './pangenomeKnownAlleles.ts'
export { createElement } from 'react'
export { renderToStaticMarkup } from 'react-dom/server'`,
      resolveDir: join(dir, 'src/pangenome'),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    outfile: out,
    banner: { js: `import { createRequire as claimsRequire } from 'node:module'; const require = claimsRequire(import.meta.url);` },
    logLevel: 'error',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'claims-page-stubs',
        setup(build) {
          build.onResolve({ filter: /^hubtools\/\w+$/ }, args => {
            const copied = join(dir, 'hubtools/src', `${args.path.slice('hubtools/'.length)}.ts`)
            return !/hubPath$/.test(args.path) && existsSync(copied) ? { path: copied } : undefined
          })
          build.onResolve({ filter: /(swr|useUrlState|pangenomeWalkFormsClient)\.ts$|^hubtools\/hubPath$|PangenomeLanesFold\.tsx$/ }, args => {
            const stub = args.namespace === 'claims-stub' ? undefined : STUBBED.find(([pattern]) => pattern.test(args.path))?.[1]
            return stub ? { path: stub, namespace: 'claims-stub' } : undefined
          })
          build.onLoad({ filter: /.*/, namespace: 'claims-stub' }, args => ({ contents: STUBS[args.path], loader: 'js', resolveDir: join(dir, 'src/pangenome') }))
        },
      },
    ],
  })
  return import(pathToFileURL(out).href)
}

const served = path =>
  new Promise(resolve => {
    const server = createServer((req, res) => {
      const file = req.url.endsWith('.idx') ? `${path}.idx` : path
      const size = statSync(file).size
      const asked = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '')
      const start = asked ? Number(asked[1]) : 0
      const end = asked?.[2] ? Math.min(Number(asked[2]), size - 1) : size - 1
      if (start >= size) {
        res.writeHead(416, { 'content-range': `bytes */${size}` })
        res.end()
      } else {
        res.writeHead(asked ? 206 : 200, { 'content-length': end - start + 1, 'accept-ranges': 'bytes', ...(asked ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) })
        createReadStream(file, { start, end }).pipe(res)
      }
    })
    server.listen(0, '127.0.0.1', () => {
      server.unref()
      resolve(`http://127.0.0.1:${server.address().port}/walks.gz`)
    })
  })

async function layoutWorker(dir) {
  const replies = new Map()
  let handler
  globalThis.self = {
    addEventListener: (_type, listener) => {
      handler = listener
    },
    postMessage: reply => {
      replies.get(reply.id)?.(reply)
      replies.delete(reply.id)
    },
  }
  await import(`${dir}/src/pangenome/pangenomeGraphLayout.worker.ts`)
  let id = 0
  return request =>
    new Promise((resolve, reject) => {
      const asked = ++id
      replies.set(asked, reply => {
        if (reply.error) reject(Object.assign(new Error(reply.error.message), { name: reply.error.name }, reply.error.regionTooLarge ? { regionTooLarge: true } : {}))
        else resolve(reply.result)
      })
      handler({ data: { ...request, id: asked } })
    })
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? m)))
const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
const INLINE = new Set(['strong', 'em', 'b', 'i', 'code', 'tspan'])
const ATTRIBUTES = ['title', 'aria-label', 'alt', 'placeholder']
const attributesOf = text => Object.fromEntries([...text.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, decode(v ?? '')]))
// a key line's swatches, by the look of the marks each stands for
const keyOf = open => open.findLast(e => e.tag === 'li')?.looks
// a mark by its kind, and the outline ("replacement even") apart
const classOf = c => (c.startsWith('ui-mark ') ? c.split(' ').filter((x, i) => i < 2 || x === 'even') : c.split(' ').slice(0, 1)).join('.')
// where an element is drawn, in percent of its track: a mark's left and width,
// a ruler tick's left
const drawnAt = style => {
  const [left, width] = ['left', 'width'].map(k => new RegExp(`(?:^|;)\\s*${k}:\\s*(-?[\\d.e+-]+)%`).exec(style)?.[1])
  return left === undefined ? undefined : { left: Number(left), ...(width === undefined ? {} : { width: Number(width) }) }
}
const placeOf = (tag, a) => `${tag}${a.class ? `.${classOf(a.class)}` : ''}${a['aria-live'] ? '[aria-live]' : ''}${a.role ? `[role=${a.role}]` : ''}`

export function textsOf(markup, prefix = '') {
  const out = []
  const open = [{ place: 'top', text: '', skip: false }]
  // A string inside an allele card is marked, since the card's citations and
  // the separator between them are said under their own places ("a", "span"):
  // the card is told wherever the window holds a cited allele, and is not of
  // the map, so the checks that hold the map have to know it apart
  const said = (place, text, at, looks = [], mark) => {
    const t = text.replace(/\s+/g, ' ').trim()
    if (t !== '' && !open.some(e => e.skip)) out.push({ place: `${prefix}${place}`, text: t, ...(open.some(e => e.place === 'p.ui-allele') ? { card: true } : {}), ...(at ? { at } : {}), ...(looks.length > 0 ? { looks } : {}), ...(mark ? { mark } : {}) })
  }
  for (const [, comment, close, tag, attrs, selfClosed, text] of markup.matchAll(/(<!--[\s\S]*?-->)|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g)) {
    if (comment) {
    } else if (text !== undefined) open.at(-1).text += decode(text)
    else if (close) {
      const e = open.length > 1 ? open.pop() : undefined
      if (e && INLINE.has(e.tag)) open.at(-1).text += e.text
      else if (e) said(e.place, e.text, e.at, e.looks)
    } else {
      const a = attributesOf(attrs)
      const place = placeOf(tag.toLowerCase(), a)
      const skip = tag === 'div' && a.class?.split(' ').includes('ui-form')
      const at = drawnAt(a.style ?? '')
      const mark = a.class?.startsWith('ui-mark ') ? a.class.slice('ui-mark '.length).replace(/ (?:clip-left|clip-right|lit)\b/g, '') : undefined
      if (mark) keyOf(open)?.push(mark)
      open.push({ tag: tag.toLowerCase(), place, text: '', skip, at, looks: [] })
      for (const name of ATTRIBUTES) if (a[name] !== undefined) said(`${place}@${name}`, a[name], at, [], mark)
      if (selfClosed || VOID.has(tag.toLowerCase())) {
        const e = open.pop()
        said(e.place, e.text, e.at)
      }
    }
  }
  return out
}

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// a string's names as the kinds they are; an allele card's words are its
// entry's, whatever the page is titled, so the title names nothing there
const naming = (answer, contig, countedChanges, references) => {
  const allele = answer.alleles.flatMap(a => [[a.name, '{allele}'], [a.about, '{allele about}'], ...a.citations.map(c => [c.label, '{citation}']), ...countedChanges(a).map(c => [c.label, '{allele change}'])])
  const titled = [...(answer.title ? [[answer.title, '{title}']] : []), ...(answer.example?.description ? [[answer.example.description, '{example about}']] : [])]
  const genes = answer.genes.map(g => [g.symbol, '{gene}'])
  const by = pairs => pairs.filter(([name]) => name).toSorted((a, b) => b[0].length - a[0].length)
  const [inCard, elsewhere] = [by([...genes, ...allele]), by([...genes, ...allele, ...titled])]
  return (text, place) =>
    (place === 'p.ui-allele' ? inCard : elsewhere)
      .reduce((t, [name, as]) => t.replace(new RegExp(`(?<![\\w-])${escape(name)}(?![\\w-])`, 'g'), as), text)
      .replace(new RegExp(`(?<!(?:${['GRCh38', 'CHM13', 'hg38', 'T2T-CHM13', ...references].map(escape).join('|')}) )(?<![\\w#-])${escape(contig)}(?![\\w:-])`, 'g'), '{contig}')
}

// the haplotypes whose lanes the page opens: those that its fold frames, by the frame's own query, and those that its link
// into JBrowse keeps, by the session's track of lanes. Each with that track, since a locus can have lanes of its own, and
// with what the lanes are called and the hovers that say their rows, the frame's after the # of its url with the reference's. A page of before jb2hubs' lanes-open branch names no
// reference in the frame's url and says "1 of 29" in a heading, which is left unread
const LANES_LINK = /^Multiway synteny/
function lanesOpened(fold, links) {
  const framed = fold && new URL(fold.src, 'https://page/').searchParams
  const hovers = new Map(fold ? new URLSearchParams(new URL(fold.src, 'https://page/').hash.slice(1)).getAll('about').map(said => [said.slice(0, said.indexOf('=')), said.slice(said.indexOf('=') + 1)]) : [])
  const reference = framed?.get('reference') ?? undefined
  const { search, hash } = new URL(links.find(l => LANES_LINK.test(l.text))?.href ?? 'https://page/')
  const session = new URLSearchParams(search || hash.slice(1)).get('session') ?? ''
  const track = session.startsWith('spec-') ? JSON.parse(session.slice('spec-'.length)).views.flatMap(v => v.tracks).find(t => t.type === 'MultiWaySyntenyDisplay') : undefined
  return [
    ...(framed ? [{ where: fold.title, track: framed.get('track'), lanes: framed.getAll('lane'), called: framed.getAll('label'), headings: reference && framed.getAll('lane').map(h => hovers.get(h) ?? ''), reference }] : []),
    ...(track ? [{ where: 'Multiway synteny ↗', track: track.trackId, lanes: track.rows?.kept ?? [], called: (track.rows?.kept ?? []).map(h => track.rows.labels?.[h] ?? h), launched: true }] : []),
  ]
}

// the drawing the page asked for, folded here as its worker does, with
// bandage-core's fold: from the haplotypes' paths where the page names their
// file and the fold takes them, else from its own cut of the walk file; every
// haplotype, then those placed where every one is refused (`placedOnly`); the
// lit haplotype read in full where the cut abridges it. Refused: a cut too
// large, a fold that fails, or one of over REFUSED_NODES nodes or
// REFUSED_ROUTES threads (AMY1's 103, in 56 nodes). Its count of nodes,
// whether it branches, the haplotypes it holds and its loops are this fold's,
// never the page's
const REFUSED_NODES = 100
const REFUSED_ROUTES = 70
// whether a fold offers a haplotype a choice: a node end with two links, or a
// link back to its own node. A link leaves its from node's end (its start
// read reversed) and enters its to node's start (its end read reversed)
const branches = edges => {
  const ends = edges.flatMap(e => [`${e.from} ${e.fromStrand === '-' ? 'start' : 'end'}`, `${e.to} ${e.toStrand === '-' ? 'end' : 'start'}`])
  return edges.some(e => e.from === e.to) || new Set(ends).size < ends.length
}
// the haplotypes a fold's walks hold, by their PanSN names
const heldBy = paths => [...new Set(paths.flatMap(p => (p.count === undefined ? [] : (p.members ?? [p.name]).map(w => w.split('#').slice(0, 2).join('#')))))]
async function folder(dir, walksUrl) {
  const src = f => import(`${dir}/src/pangenome/${f}.ts`)
  const core = p => import(`${dir}/node_modules/@jbrowse/bandage-core/dist/${p}.js`)
  const [cut, { FOLD_BELOW_BP }, { foldThreads }, { foldThreadRuns }, { loadGraph }, { ownRuns }] = await Promise.all([src('pangenomeWalkCut'), src('pangenomeGraphLayout'), ...['threadFold', 'threadFoldRuns', 'pipeline'].map(core), import(`${dir}/node_modules/@gmod/gfa-tabix/esm/index.js`)])
  const foldPaths = async (file, region, name, haplotypes) => {
    const paths = await cut.pathsOfWindow(file, region, FOLD_BELOW_BP, haplotypes)
    const fold = paths && foldThreadRuns(paths, FOLD_BELOW_BP, { name, ownRuns: ownRuns(paths) })
    return fold?.folded ? fold : undefined
  }
  const once = async (request, haplotypes) => {
    const { region, haplotype, eventsUrl } = request
    const name = `${region.chrom}:${region.start}-${region.end}`
    const file = cut.walkFile(walksUrl, eventsUrl)
    try {
      const ofPaths = eventsUrl && (await foldPaths(file, region, name, haplotypes))
      const plain = ofPaths ? {} : await cut.readWindow(file, region, [], haplotypes)
      const full = plain.tables && cut.abridgedWalks(plain.tables).some(w => w.haplotype === haplotype) ? await cut.readWindow(file, region, [haplotype], haplotypes) : plain
      const fold = ofPaths || (full.tables ? foldThreads(loadGraph(full.tables, name), FOLD_BELOW_BP) : foldThreadRuns(full.runs, FOLD_BELOW_BP, { name, ...(eventsUrl ? { ownRuns: ownRuns(full.runs) } : {}) }))
      const nodes = fold.graph?.nodes.length
      const routes = fold.graph?.paths?.length ?? 0
      return fold.graph === undefined || (!full.tables && !fold.folded) ? { refused: true, reason: String(fold.reason) } : nodes > REFUSED_NODES ? { refused: true, reason: `${nodes} nodes`, nodes } : routes > REFUSED_ROUTES ? { refused: true, reason: `${routes} routes`, nodes } : { refused: false, nodes, branches: branches(fold.graph.edges), held: heldBy(fold.graph.paths ?? []), loops: fold.graph.nodes.filter(n => n.carriers?.length).map(n => ({ length: n.length, carriers: n.carriers })) }
    } catch (e) {
      return e?.regionTooLarge ? { refused: true, reason: String(e.message).slice(0, 120) } : { refused: false, error: String(e?.message ?? e).slice(0, 120) }
    }
  }
  return async request => {
    const every = await once(request, request.haplotypes)
    return every.refused && request.placed.length < request.haplotypes.length ? { ...(await once(request, request.placed)), placedOnly: true } : every
  }
}

export async function hubsPage(dir, walksPath) {
  const [m, draw, walksUrl] = await Promise.all([bundle(dir), layoutWorker(dir), /^https?:/.test(walksPath) ? walksPath : served(walksPath)])
  const foldOf = await folder(dir, walksUrl)
  // HUBS_DATASET names the page's dataset by its id, HPRC's unless set
  const id = process.env.HUBS_DATASET ?? 'hprc'
  const chosen = m.PANGENOME_DATASETS.find(d => d.id === id)
  if (!chosen?.walksUrl) throw new Error(`HUBS_DATASET ${id} is no dataset with a walk file`)
  // jb2hubs withholds the windows of a `wrongCopy` locus (C4, FCGR), where the graph itself lines haplotypes up
  // with the wrong gene copy, a fault no check against the walk file can see. The reader is still held to the walk
  // file there, and the plants that need those windows still run; its own tests hold that the page shows nothing
  // there. `misread` haplotypes, left out at CFHR, HP and others for the same fault, are read here too, and so is a
  // locus whose page reads no walks, its own lanes in their place, with a figure (dog AMY2B) or alone (SMN), but where a
  // window row opens it by name (AMY1). At GSTM1 (`wrongGraph`) the page withholds its graph and launch alone, as here
  const dataset = { ...chosen, walksUrl, loci: chosen.loci.map(l => ({ ...l, wrongCopy: undefined, misread: undefined, lanes: l.lanes?.figure || l.lanes?.alone ? undefined : l.lanes })) }
  // the names a loop of the drawing may have, where the dataset has gene files for its haplotypes
  const { haplotypeGenesUrl } = dataset.graphBrowser ?? {}
  const loopNames = haplotypeGenesUrl ? await loopGenes(dir, haplotypeGenesUrl) : undefined
  // the page's name for its reference, and the walk file's, which the graph's words use
  const references = [dataset.reference.label, ...(await m.walkFile(walksUrl).getHeader()).references]
  const examples = m.pangenomeExamples(dataset)
  const render = (state, of) => {
    globalThis.claimsPage = Object.assign(state, { fold: undefined })
    return m.renderToStaticMarkup(m.createElement(m.PangenomeRegionBox, { dataset: of }))
  }
  return async (w, forms) => {
    const contig = w.refName.split('#').at(-1)
    // a window row's `asked` opens the page by a locus' name, the one way to
    // lanes of its own (AMY1): only where the page has them at this window
    const own = chosen.loci.find(l => l.gene === w.asked && l.lanes && !l.lanes.figure && l.chrom === contig && l.start === w.start && l.end === w.end)
    const opened = own ? { ...dataset, loci: dataset.loci.map(l => (l.id === own.id ? { ...l, lanes: own.lanes } : l)) } : dataset
    const asked = own ? w.asked : m.formatRegion({ chrom: contig, start: w.start, end: w.end })
    let answer
    let request
    let drawing = { data: undefined, error: undefined }
    const state = {
      asked,
      walkForms: async ({ region, movedCopiesUrl }) => {
        if (movedCopiesUrl !== dataset.movedCopiesUrl) throw new Error(`the page asked for its rows with ${movedCopiesUrl ?? 'no'} list of moved copies, not ${dataset.movedCopiesUrl}`)
        if (!forms || region.start !== w.start || region.end !== w.end) throw new Error(`the page asked ${region.chrom}:${region.start}-${region.end}, not the read's window`)
        return forms
      },
      swr: key =>
        !key
          ? { data: undefined, isValidating: false, isLoading: false, mutate: () => {} }
          : key[0] === 'pangenome-region'
            ? { data: answer, isValidating: false, isLoading: false, mutate: () => {} }
            : ((request = key[1]), { ...drawing, isValidating: false, isLoading: false, mutate: () => {} }),
    }
    globalThis.claimsPage = state
    answer = await m.regionAnswer(opened, examples, asked)
    render(state, opened)
    if (request) drawing = await draw(request).then(data => ({ data, error: undefined }), error => ({ data: undefined, error }))
    // a drawing that failed but was not refused, a timeout or a lost fetch,
    // leaves the page its rows and an error, and the fold unjudged
    const unrefused = drawing.error !== undefined && !drawing.error.regionTooLarge
    const { loops = [], ...fold } = (request && (unrefused ? { unknown: String(drawing.error.message).slice(0, 200) } : await foldOf(request))) ?? {}
    const onLoops = loopNames && drawing.data ? await loopNames(loops) : { named: () => false, most: 0 }
    const onLoop = onLoops.named
    const pageGenes = new Set((answer.genes ?? []).map(g => g.symbol))
    const markup = render(state, opened)
    // the page's links as rendered
    const links = html => [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([^<]*)/g)].map(([, href, text]) => ({ href: decode(href), text: decode(text).trim() }))
    const image = markup.includes('<img') ? drawing.data?.image : undefined
    const svg = image ? decodeURIComponent(image.slice(image.indexOf(',') + 1)) : ''
    const named = naming(answer, contig, m.countedChanges, references)
    // each row's members and marks as the page holds them, which no string
    // shows, for the member check
    const panel = answer.reading?.panel
    const lanes = lanesOpened(state.fold, links(markup))
    const walkLanes = dataset.graphBrowser?.haplotypeLanesTrackId
    const spaced = text => text.replace(/\s+/g, ' ')
    const unnamed = unnamedRow(panel?.rows ?? [], dataset.memberNames)
    const wordsOf = (text, place) => named(place === LANE || ROW_PLACES.has(place) ? unnamed(text) : text, place)
    const headings = lanes.filter(l => l.where === state.fold?.title && l.track === walkLanes).flatMap(l => (l.reference ? [{ place: LANE, raw: l.reference, text: l.reference.replace(dataset.reference.label, '{reference}') }, ...l.headings.map(spaced).map(raw => ({ place: LANE, raw, text: wordsOf(raw, LANE) }))] : []))
    return {
      rows: (panel?.rows ?? []).map(r => ({ label: r.label, members: r.members, marks: r.marks.map(k => ({ kind: k.kind, start: k.start, end: k.end, state: k.state })) })),
      alleles: answer.alleles ?? [],
      // whether the page says of a locus here that its graph alone is wrong, so it draws none and opens no JBrowse
      graphWrong: answer.wrongGraph === true,
      // whether it shows a locus' own lanes alone, and so does not say that changes are not listed
      lanesAlone: own?.lanes.alone === true,
      drawn: !!drawing.data,
      fold: request && fold,
      request: request && { haplotype: request.haplotype, haplotypes: request.haplotypes ?? [], placed: request.placed ?? [], lit: request.lit ?? [] },
      swatches: drawing.data?.lit ?? [],
      links: links(markup),
      // the lanes it opens, and the track of those read off the walks
      lanes,
      walkLanes,
      refName: w.refName,
      // what its rows' animals are called, where they have names
      memberNames: dataset.memberNames,
      // whether the page says of a locus here that lanes read off the walks would join the wrong copies
      lanesWrong: dataset.loci.some(l => l.walkLanesWrong && l.chrom === contig && l.start < answer.region.end && answer.region.start < l.end),
      genes: answer.genes ?? [],
      // the genes that its loops may name, and how many there can be
      onLoops,
      drawnRegion: drawing.data?.region,
      foldedBelowBp: drawing.data?.foldedBelowBp,
      strings: [...textsOf(markup), ...textsOf(svg, 'svg ').filter(s => /^svg (text|title)\b/.test(s.place))].flatMap(s => s.text.split(/(?<=\.) (?=[A-Z0-9])/).map(text => ({ ...s, raw: text, text: s.place === 'svg text' && !pageGenes.has(text) && onLoop(text) ? '{loop gene}' : wordsOf(text, s.place) }))).concat(headings),
    }
  }
}
