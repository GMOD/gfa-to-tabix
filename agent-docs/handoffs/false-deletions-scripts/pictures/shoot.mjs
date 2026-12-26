// shoot.mjs <jobs.json> <outdir> : each job in jbrowse.org's JBrowse with the live plugin (before) and with the built one (after), the pointer on the place whose hover says `find`
import fs from 'node:fs'
import { launch } from '/tmp/claude-1001/s/834972412892/scratchpad/elsewhere/plugin/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import { candidateServer } from '/tmp/claude-1001/s/834972412892/scratchpad/elsewhere/plugin/scripts/serveCandidate.mjs'
const [jobs, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true })
const b = await launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader'], protocolTimeout: 300000 })
const tip = p => p.evaluate(() => [...document.querySelectorAll('div[style*="rgba(0, 0, 0, 0.75)"]')].map(e => e.innerText).filter(Boolean).join('\n'))
for (const { name, set, assembly, loc, track, find, height = 620, display = {}, xs = [650, 500, 800, 350, 950] } of JSON.parse(fs.readFileSync(jobs, 'utf8'))) { let spot
  for (const side of ['before', 'after']) { const p = await b.newPage(); await p.setViewport({ width: 1400, height: height + 230 }); if (side === 'after') await candidateServer('/tmp/claude-1001/s/834972412892/scratchpad/both/dist')(p)
    const session = { views: [{ type: 'LinearGenomeView', assembly, loc, tracks: [{ trackId: track, type: 'LinearGraphDisplay', height, ...display }] }] }
    try { await p.goto(`https://jbrowse.org/code/jb2/main/?config=${encodeURIComponent(`https://jbrowse.org/pangenome/${set}/config.json`)}&session=spec-${encodeURIComponent(JSON.stringify(session))}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
      await p.waitForFunction(() => document.querySelector('[data-testid="app-ready-marker"]')?.getAttribute('data-app-phase') === 'ready' && !/Loading|Fetching|Downloading|Laying out|Folding|Reading/i.test(document.body.innerText), { timeout: 200000, polling: 500 }); await new Promise(r => setTimeout(r, 4000))
    } catch (e) { console.log(name, side, 'NOT READY', e.message) }
    const at = async (x, y) => { await p.mouse.move(x, y); await new Promise(r => setTimeout(r, 40)); return tip(p) }
    const want = new RegExp(find), seen = new Set(); let said = ''
    if (spot) { await p.mouse.move(spot[0] - 3, spot[1] - 3); await at(...spot); await new Promise(r => setTimeout(r, 500)); said = await at(...spot) }
    if (!want.test(said)) scan: for (const x of xs) for (let y = 230; y < height + 200; y += 3) { const t = await at(x, y); if (t) seen.add(t.split('\n')[0]); if (want.test(t)) { spot = [x, y]; said = t; break scan } }
    await p.mouse.move(spot?.[0] ?? 9, (spot?.[1] ?? 9)); await new Promise(r => setTimeout(r, 900)); await p.screenshot({ path: `${out}/${name}.${side}.png` }); console.log('==', name, side, spot, JSON.stringify(said || [...seen].slice(0, 30))); await p.close() } }
await b.close()
