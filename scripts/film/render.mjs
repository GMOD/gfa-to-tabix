// Draws web/film.html, or another film, to pictures or video.
//
//   node render.mjs stills <web dir> <out dir> <seconds,seconds,…>
//   node render.mjs video <web dir> <voice.wav> <out.mp4> [frames a second] [Chromes]
//
// FILM=claims draws web/claims.html.
//
// Each frame is a function of its time, so the film is split among several Chromes that each
// encode a stretch of it, and ffmpeg joins the stretches with the voice.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'

import { openPage } from './chrome.mjs'

const [mode, web, ...rest] = process.argv.slice(2)
const name = process.env.FILM ?? 'film'
// The voice comes at -22 LUFS with peaks near the top, so it is raised to about -16 and its highest samples held under -1.5 dB
const LOUDER = 'volume=6.5dB,alimiter=limit=0.84:attack=3:release=60:level=false,aresample=48000'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const path = join(web, normalize(new URL(req.url, 'http://x').pathname))
  if (!existsSync(path)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' })
  createReadStream(path).pipe(res)
}).listen(0, '127.0.0.1')
await once(server, 'listening')
const url = `http://127.0.0.1:${server.address().port}/${name}.html`

// On a busy machine a page now and then fails to load its files, for a reason not found, so it has three tries
async function filmPage(tries = 3) {
  const page = await openPage()
  try {
    await page.goto(url)
    await page.until('window.ready === true', 15)
    return page
  } catch (e) {
    await page.close()
    if (tries > 1) return filmPage(tries - 1)
    throw new Error(`${e.message}\n${page.logs.join('\n')}`)
  }
}
const frame = async (page, t, type, quality) => {
  const data = await page.evaluate(
    `(draw(${t}), document.getElementById('film').toDataURL('${type}', ${quality}))`,
  )
  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')
}
const run = async (command, args, input) => {
  const child = spawn(command, args, { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] })
  if (input) await input(child.stdin)
  const [code] = await once(child, 'exit')
  if (code) throw new Error(`${command} exited with ${code}`)
}

if (mode === 'stills') {
  const [out, times] = rest
  mkdirSync(out, { recursive: true })
  const page = await filmPage()
  for (const t of times.split(',').map(Number)) {
    writeFileSync(join(out, `${t.toFixed(1).padStart(5, '0')}.jpg`), await frame(page, t, 'image/jpeg', 0.9))
  }
  console.log(page.logs.join('\n') || 'no errors')
  await page.close()
} else {
  const [voice, out, fps = '60', workers = '6'] = rest
  const work = mkdtempSync(join(tmpdir(), 'film-'))
  process.on('exit', () => rmSync(work, { recursive: true, force: true }))
  const probe = await filmPage()
  const total = Math.ceil((await probe.evaluate('film.seconds')) * Number(fps))
  await probe.close()
  // Short stretches, so that a Chrome that stops answering costs one stretch and not the film
  const LENGTH = 500
  const parts = Array.from({ length: Math.ceil(total / LENGTH) }, (_, i) => join(work, `${i}.mp4`))
  const drawPart = async (page, i) => {
    const encode = ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+full_chroma_inp', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '2', parts[i]]
    await run('ffmpeg', encode, async stdin => {
      try {
        for (let f = i * LENGTH; f < Math.min(total, (i + 1) * LENGTH); f++) {
          if (!stdin.write(await frame(page, f / Number(fps), 'image/jpeg', 0.96))) await once(stdin, 'drain')
        }
      } finally {
        stdin.end()
      }
    })
    if (page.logs.length) throw new Error(page.logs.join('\n'))
  }
  let next = 0
  let done = 0
  await Promise.all(
    Array.from({ length: Number(workers) }, async () => {
      let page = await filmPage()
      for (let i = next++; i < parts.length; i = next++) {
        for (let tries = 3; ; tries--) {
          try {
            await drawPart(page, i)
            break
          } catch (e) {
            if (tries === 1) throw e
            console.log(`stretch ${i} again: ${e.message}`)
            await page.close()
            page = await filmPage()
          }
        }
        console.log(`${++done} of ${parts.length} stretches`)
      }
      await page.close()
    }),
  )
  const list = join(work, 'list.txt')
  writeFileSync(list, parts.map(p => `file '${p}'`).join('\n'))
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', voice, '-c:v', 'copy', '-af', LOUDER, '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out])
  console.log(out, total, 'frames')
}
server.close()
