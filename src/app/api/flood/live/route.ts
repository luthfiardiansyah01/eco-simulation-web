import { parseProviderPayload } from '@/lib/flood/live/payload'

/**
 * Server-side relay for official water-level data. The browser never calls the
 * provider directly, so the address and key stay on the server and the
 * provider sees one request per minute instead of one per visitor.
 *
 * Configure with FLOOD_LIVE_URL (https only) and, if the provider needs one,
 * FLOOD_LIVE_TOKEN. Without FLOOD_LIVE_URL the route reports `configured:false`
 * and the app keeps using the simulation.
 */
export const dynamic = 'force-dynamic'

const TIMEOUT_MS = 8_000

export async function GET() {
  const url = process.env.FLOOD_LIVE_URL
  if (!url) return Response.json({ configured: false })

  let target: URL
  try {
    target = new URL(url)
  } catch {
    return Response.json({ configured: false })
  }
  if (target.protocol !== 'https:') return Response.json({ configured: false })

  const headers: HeadersInit = { Accept: 'application/json' }
  if (process.env.FLOOD_LIVE_TOKEN) {
    headers.Authorization = `Bearer ${process.env.FLOOD_LIVE_TOKEN}`
  }

  try {
    const upstream = await fetch(target, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!upstream.ok) {
      return Response.json({ configured: true, error: 'upstream' }, { status: 502 })
    }
    const payload = parseProviderPayload(await upstream.json())
    if (!payload) {
      return Response.json({ configured: true, error: 'format' }, { status: 502 })
    }
    return Response.json(
      { configured: true, ...payload },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=60' } }
    )
  } catch {
    return Response.json({ configured: true, error: 'upstream' }, { status: 502 })
  }
}
