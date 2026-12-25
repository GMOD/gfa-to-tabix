// A file or a URL as the readers take one, read by ranges, with the bytes counted
import { fstatSync, openSync, readFileSync, readSync } from 'node:fs'

export const read = { bytes: 0, requests: 0 }

export async function ask(url, range) {
  for (let tries = 1; ; tries++) {
    const answer = await fetch(url, range ? { headers: { range } } : {}).catch(e => ({ status: String(e) }))
    if (answer.status === (range ? 206 : 200)) {
      const bytes = new Uint8Array(await answer.arrayBuffer())
      read.bytes += bytes.length
      read.requests++
      return bytes
    }
    if (tries === 4) throw new Error(`${url} ${range ?? ''}: ${answer.status}`)
    await new Promise(resolve => setTimeout(resolve, 500 * 2 ** tries))
  }
}

export function handle(path) {
  if (/^https?:/.test(path)) {
    return {
      source: path,
      read: (length, at) => (length > 0 ? ask(path, `bytes=${at}-${at + length - 1}`) : new Uint8Array(0)),
      readFile: () => ask(path),
      stat: async () => ({ size: +(await fetch(path, { method: 'HEAD' })).headers.get('content-length') }),
    }
  }
  const file = openSync(path)
  return {
    source: path,
    read: async (length, at) => {
      const bytes = new Uint8Array(length)
      return bytes.subarray(0, readSync(file, bytes, 0, length, at))
    },
    readFile: async () => new Uint8Array(readFileSync(path)),
    stat: async () => ({ size: fstatSync(file).size }),
  }
}
