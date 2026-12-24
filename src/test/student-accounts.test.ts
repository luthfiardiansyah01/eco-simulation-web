// @vitest-environment node
/** Teacher-issued accounts: who may create, manage and sign in to them. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const guru = id(1)
const otherGuru = id(2)
const ani = id(3)
const budi = id(4)
const free = id(5)

let db: PGlite
let classId: string
let otherClassId: string
let code: string
let aniPin: string

async function run<T = Record<string, unknown>>(
  who: string | 'service' | 'anon',
  sql: string,
  params: unknown[] = []
) {
  const role = who === 'anon' ? 'anon' : who === 'service' ? 'service_role' : 'authenticated'
  const uid = who === 'anon' || who === 'service' ? '' : who
  await db.exec(`set role ${role}; set test.uid = '${uid}';`)
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

const register = async (teacher: string, cls: string, student: string, alias: string) =>
  (await run<{ r: { number: number; pin: string } }>(
    'service', `select public.register_student($1, $2, $3, $4) as r`, [teacher, cls, student, alias]
  ))[0].r

const verify = async (number: number, pin: string, classCode = code) =>
  (await run<{ r: { status: string; student_id?: string } }>(
    'service', `select public.verify_student_pin($1, $2, $3) as r`, [classCode, number, pin]
  ))[0].r

const wrong = (pin: string) => (pin === '000000' ? '111111' : '000000')

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `)
  await db.exec(read('supabase/schema.sql'))
  for (const user of [guru, otherGuru, ani, budi, free]) {
    await db.exec(`insert into auth.users (id, email) values ('${user}', '${user}@x.invalid')`)
  }
  await db.exec(`
    insert into public.schools (id, name)
      values ('aaaaaaaa-0000-0000-0000-000000000000', 'SMP A');
    update public.profiles set role = 'teacher', school_id = 'aaaaaaaa-0000-0000-0000-000000000000'
      where id in ('${guru}', '${otherGuru}');
  `)
  classId = (await run<{ c: string }>(guru, `select public.create_class('7A') as c`))[0].c
  otherClassId = (await run<{ c: string }>(otherGuru, `select public.create_class('7B') as c`))[0].c
  code = (await run<{ code: string }>(guru, 'select code from public.class_codes'))[0].code
  aniPin = (await register(guru, classId, ani, '  Ani  ')).pin
  await register(guru, classId, budi, 'Budi')
}, 60_000)

afterAll(() => db.close())

describe('issued accounts', () => {
  it('get numbers in order, a six digit PIN and class membership', async () => {
    expect(aniPin).toMatch(/^\d{6}$/)
    expect(await run(guru, 'select number, alias from public.student_accounts order by number'))
      .toEqual([{ number: 1, alias: 'Ani' }, { number: 2, alias: 'Budi' }])
    expect(await run(guru, `select count(*)::int as n from public.class_members`)).toEqual([{ n: 2 }])
  })

  it('can only be registered by the server, for the teacher who owns the class', async () => {
    const call = `select public.register_student('${guru}', '${classId}', '${free}', 'x')`
    await expect(run(guru, call)).rejects.toThrow('permission denied')
    await expect(run('anon', call)).rejects.toThrow('permission denied')
    await expect(register(guru, otherClassId, free, 'x')).rejects.toThrow('Not allowed')
  })

  it('never expose the PIN hash, and hide aliases from others', async () => {
    await expect(run(guru, 'select pin_hash from public.student_accounts')).rejects.toThrow('permission denied')
    await expect(run(guru, `update public.student_accounts set alias = 'z'`)).rejects.toThrow('permission denied')
    for (const who of [otherGuru, ani, free]) {
      expect(await run(who, 'select alias from public.student_accounts')).toEqual([])
    }
  })

  it('cannot join or leave classes on their own', async () => {
    const otherCode = (await run<{ code: string }>(otherGuru, 'select code from public.class_codes'))[0].code
    await expect(run(ani, `select public.join_class('${otherCode}')`)).rejects.toThrow('Only a student')
    await expect(run(ani, `select public.remove_class_member('${classId}', '${ani}')`))
      .rejects.toThrow('Not allowed')
  })
})

describe('sign-in check', () => {
  it('accepts the right PIN with the code in any case', async () => {
    expect(await verify(1, aniPin, ` ${code.toLowerCase()} `)).toEqual({ status: 'ok', student_id: ani })
  })

  it('gives the same answer for a wrong code, number or PIN', async () => {
    for (const result of [
      await verify(1, aniPin, 'FFFFFFFFFF'),
      await verify(9, aniPin),
      await verify(1, wrong(aniPin)),
    ]) expect(result).toEqual({ status: 'invalid' })
    await verify(1, aniPin)
  })

  it('is not callable with a browser key', async () => {
    const call = `select public.verify_student_pin('${code}', 1, '${aniPin}')`
    await expect(run('anon', call)).rejects.toThrow('permission denied')
    await expect(run(ani, call)).rejects.toThrow('permission denied')
  })

  it('locks after five wrong PINs, even for the right one, until the PIN is reset', async () => {
    for (let i = 0; i < 5; i += 1) await verify(1, wrong(aniPin))
    expect(await verify(1, aniPin)).toEqual({ status: 'locked' })

    await expect(run(otherGuru, `select public.reset_student_pin('${ani}')`)).rejects.toThrow('Not allowed')
    await expect(run(ani, `select public.reset_student_pin('${ani}')`)).rejects.toThrow('Not allowed')
    const [{ pin }] = await run<{ pin: string }>(guru, `select public.reset_student_pin('${ani}') as pin`)
    expect((await verify(1, pin)).status).toBe('ok')
  })
})

describe('deleting', () => {
  it('stops a teacher from leaving issued accounts behind', async () => {
    await expect(run(guru, 'select public.delete_my_account()')).rejects.toThrow('Delete your students first')
  })

  it('lets only their teacher delete a student, with their data', async () => {
    await expect(run(otherGuru, `select public.delete_student('${ani}')`)).rejects.toThrow('Not allowed')
    await expect(run(guru, `select public.delete_student('${free}')`)).rejects.toThrow('Not allowed')
    await run(guru, `select public.delete_student('${ani}')`)
    await run(guru, `select public.delete_student('${budi}')`)
    const { rows } = await db.query(
      `select id from public.profiles where id in ('${ani}', '${budi}')`)
    expect(rows).toEqual([])
    await run(guru, 'select public.delete_my_account()')
  })
})
