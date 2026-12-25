import { describe, expect, it } from 'vitest'
import { navType } from '@/lib/nav-direction'

describe('direction between pages', () => {
  it('goes forward deeper into a mission and back towards home', () => {
    expect(navType('/', '/region')).toBe('nav-forward')
    expect(navType('/mission/west-java', '/briefing/west-java/1')).toBe('nav-forward')
    expect(navType('/play/west-java/1', '/mission/west-java')).toBe('nav-back')
    expect(navType('/settings', '/')).toBe('nav-back')
  })

  it('has no direction within the same level or without a path', () => {
    expect(navType('/briefing/west-java/1', '/briefing/west-java/1?difficulty=hard')).toBeNull()
    expect(navType(null, '/region')).toBeNull()
    expect(navType('/', 'https://example.org')).toBeNull()
  })
})
