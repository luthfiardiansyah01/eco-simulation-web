// @vitest-environment node
/** Anyone may send feedback; nobody can read it through the app. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let db: PGlite

async function asGuest(sql: string) {
  await db.exec('set role anon')
  try {
    return (await db.query(sql)).rows
  } finally {
    await db.exec('reset role')
  }
}

const send = (n: number, ease = 2, comment = 'null') =>
  asGuest(`select public.submit_feedback(
    '00000000-0000-0000-0000-${String(n).padStart(12, '0')}', 'student', ${ease}, 3, ${comment})`)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select null::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  await db.exec(readFileSync(resolve(process.cwd(), 'supabase/schema.sql'), 'utf8'))
}, 60_000)

afterAll(() => db.close())

describe('app feedback', () => {
  it('stores a guest answer once, with a blank comment as none', async () => {
    await send(1, 2, "'   '")
    await send(1)
    const { rows } = await db.query('select role, ease, fun, comment from public.app_feedback')
    expect(rows).toEqual([{ role: 'student', ease: 2, fun: 3, comment: null }])
  })

  it('refuses a rating out of range and a long comment', async () => {
    await expect(send(2, 4)).rejects.toThrow()
    await expect(send(3, 1, `'${'a'.repeat(301)}'`)).rejects.toThrow()
  })

  it('cannot be read or written directly', async () => {
    await expect(asGuest('select * from public.app_feedback')).rejects.toThrow('permission denied')
    await expect(asGuest('delete from public.app_feedback')).rejects.toThrow('permission denied')
  })

  it('limits how fast it fills', async () => {
    for (let n = 10; n < 69; n += 1) await send(n)
    await expect(send(100)).rejects.toThrow('rate limit')
  })
})
