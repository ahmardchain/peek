// Entry for the single Vercel Function behind every Peek API route. scripts/build.mjs bundles it to api/index.js,
// and vercel.json rewrites all paths there.
// Node.js runtime on Fluid Compute; Web-standard Request/Response handlers.
import { envFromProcess } from './env'
import { handle } from './index'

export function GET(request: Request) {
  return handle(request, envFromProcess())
}

export function POST(request: Request) {
  return handle(request, envFromProcess())
}
