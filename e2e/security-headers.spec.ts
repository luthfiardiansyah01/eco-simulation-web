import { expect, test } from '@playwright/test'

test('pages refuse framing and do not advertise the framework', async ({ request }) => {
  for (const path of ['/', '/login', '/api/flood/rain']) {
    const headers = (await request.get(path)).headers()
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'")
    expect(headers['x-frame-options'], path).toBe('DENY')
    expect(headers['x-content-type-options'], path).toBe('nosniff')
    expect(headers['x-powered-by'], path).toBeUndefined()
  }
})
