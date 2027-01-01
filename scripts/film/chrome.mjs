// Chrome over its debugging protocol, with Node's own WebSocket and no package.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// A stopped script would leave its Chromes running, each with a profile of 170 MB
const open = new Map()
// its helpers too, which would write to the profile while it is removed
const end = chrome => {
  try {
    process.kill(-chrome.pid, 'SIGKILL')
  } catch {} // it has ended already
}
const clean = () => {
  for (const [profile, chrome] of open) {
    end(chrome)
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  open.clear()
}
process.on('exit', clean)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1))

export async function openPage({ width = 1920, height = 1080, scale = 1 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'film-chrome-'))
  const chrome = spawn(
    process.env.CHROME ?? 'google-chrome',
    [
      '--headless=new',
      '--no-sandbox',
      '--hide-scrollbars',
      '--mute-audio',
      '--force-color-profile=srgb',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'], detached: true },
  )
  open.set(profile, chrome)
  const browserUrl = await new Promise((resolve, reject) => {
    let text = ''
    chrome.stderr.on('data', d => {
      text += d
      const found = text.match(/ws:\/\/\S+/)
      if (found) resolve(found[0])
    })
    chrome.on('exit', code => reject(new Error(`Chrome exited with ${code}: ${text}`)))
  })
  const { host } = new URL(browserUrl)
  const targets = await (await fetch(`http://${host}/json`)).json()
  const socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }))

  let id = 0
  const waiting = new Map()
  const logs = []
  socket.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data)
    if (m.id && waiting.has(m.id)) {
      const { resolve, reject } = waiting.get(m.id)
      waiting.delete(m.id)
      if (m.error) reject(new Error(JSON.stringify(m.error)))
      else resolve(m.result)
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails
      logs.push(`exception: ${d.exception?.description ?? d.text}`)
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      logs.push(`console: ${m.params.args.map(a => a.value ?? a.description).join(' ')}`)
    }
  })
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mine = ++id
      // Without a limit, one lost answer stops a render for good
      const timer = setTimeout(() => {
        waiting.delete(mine)
        reject(new Error(`no answer from Chrome in 60 s: ${method}`))
      }, 60_000)
      const settle = f => v => (clearTimeout(timer), f(v))
      waiting.set(mine, { resolve: settle(resolve), reject: settle(reject) })
      socket.send(JSON.stringify({ id: mine, method, params }))
    })
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })

  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    }
    return r.result.value
  }
  const until = async (expression, seconds = 60) => {
    for (const stop = Date.now() + seconds * 1000; Date.now() < stop;) {
      const value = await evaluate(expression).catch(() => undefined)
      if (value) return value
      await new Promise(resolve => setTimeout(resolve, 250))
    }
    throw new Error(`not within ${seconds} s: ${expression}`)
  }
  return {
    send,
    evaluate,
    until,
    logs,
    goto: url => send('Page.navigate', { url }),
    shot: async opts =>
      Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...opts })).data, 'base64'),
    close: async () => {
      const gone = new Promise(resolve => chrome.once('exit', resolve))
      socket.close()
      end(chrome)
      await gone
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      open.delete(profile)
    },
  }
}
