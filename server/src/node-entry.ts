// Node.js entry for the single Vercel Function behind every Peek API route.
// scripts/build.mjs bundles this file into .vercel/output (Vercel's Build Output API), and every path is routed to it.
// It turns Node's request into a Web Request, runs the shared handler, and streams the Web Response back.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { envFromProcess } from './env'
import { handle } from './index'

export default async function nodeHandler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost'
  const url = new URL(req.url ?? '/', `https://${Array.isArray(host) ? host[0] : host}`)

  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) value.forEach((v) => headers.append(key, v))
    else if (value !== undefined) headers.set(key, value)
  }

  let body: ArrayBuffer | undefined
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const buf = Buffer.concat(chunks)
    body = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
  }

  const response = await handle(new Request(url, { method: req.method, headers, body }), envFromProcess())

  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(Buffer.from(await response.arrayBuffer()))
}
