import { describe, expect, it, vi } from 'vitest'
import { createBrowserClient } from '@supabase/ssr'
import { createAttemptTracker, FREE_ACTION_RECORD_LIMIT } from '@/lib/gameplay/session'
import { submitCompletedAttempt } from '@/lib/supabase/progress'

vi.mock('@supabase/ssr', () => ({ createBrowserClient: vi.fn() }))

describe('attempt tracker', () => {
  it('returns one record per play-through', () => {
    let time = 1_000
    const tracker = createAttemptTracker('west-java', 1, 'hard', () => time)
    expect(tracker.close()).toBeNull()

    tracker.record('plant_tree')
    time += 42_000
    const first = tracker.close()
    expect(first).toMatchObject({ actions: ['plant_tree'], durationSeconds: 42 })
    expect(tracker.close()).toBeNull()

    tracker.restart()
    tracker.record('clean_waste')
    expect(tracker.close()?.id).not.toBe(first?.id)
  })

  it('stops recording free actions at the limit but keeps costed ones', () => {
    const tracker = createAttemptTracker('west-java', 1, 'normal')
    for (let i = 0; i < FREE_ACTION_RECORD_LIMIT + 10; i += 1) tracker.record('open_map')
    tracker.record('plant_tree')
    expect(tracker.close()?.actions).toHaveLength(FREE_ACTION_RECORD_LIMIT + 1)
  })
})

describe('submitCompletedAttempt', () => {
  const attempt = {
    id: 'a', regionId: 'west-java', level: 1, difficulty: 'normal' as const,
    actions: ['plant_tree' as const], durationSeconds: 1,
  }
  const stats = {
    pollutionFinal: 1, biodiversityFinal: 2, waterQualityFinal: 3,
    fishPopulationFinal: 4, treesPlanted: 5, dronesDeployed: 6,
  }

  it('falls back to complete_mission before the database is migrated', async () => {
    const rpc = vi.fn(async (name: string) =>
      name === 'submit_attempt'
        ? { data: null, error: { code: 'PGRST202', message: 'missing' } }
        : { data: { user_id: 'u', region_id: 'west-java' }, error: null }
    )
    vi.mocked(createBrowserClient).mockReturnValue({
      auth: { getUser: async () => ({ data: { user: { id: 'u' } } }) },
      rpc,
    } as never)

    expect(await submitCompletedAttempt(attempt, stats)).toMatchObject({ ok: true })
    expect(rpc).toHaveBeenLastCalledWith('complete_mission', expect.objectContaining({ p_trees: 5 }))
  })
})
