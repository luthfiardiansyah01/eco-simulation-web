// @vitest-environment node
/**
 * Row level security and role rules, run on an embedded Postgres (PGlite).
 * Supabase's roles, auth schema and default grants are imitated below.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

const ids = {
  ani: '00000000-0000-0000-0000-000000000001',
  budi: '00000000-0000-0000-0000-000000000002',
  guru: '00000000-0000-0000-0000-000000000003',
  otherGuru: '00000000-0000-0000-0000-000000000004',
  viewer: '00000000-0000-0000-0000-000000000005',
}
type User = keyof typeof ids

let db: PGlite

async function run<T = Record<string, unknown>>(user: User | 'anon', sql: string): Promise<T[]> {
  const role = user === 'anon' ? 'anon' : 'authenticated'
  const uid = user === 'anon' ? '' : ids[user]
  await db.exec(`set role ${role}; set test.uid = '${uid}';`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role; reset test.uid;')
  }
}

const visibleIds = async (user: User, table: string, column: string) =>
  (await run<{ id: string }>(user, `select distinct ${column} as id from public.${table}`))
    .map((row) => row.id)
    .sort()

let classId: string
let otherClassId: string

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  await db.exec(read('supabase/schema.sql'))
  // Closed to users since the security audit; its replay rules are still tested.
  await db.exec('grant execute on function public.submit_attempt(uuid, text, integer, text, text[], integer, text) to authenticated')
  // The migration must be safe to run again.
  await db.exec(read('supabase/migrations/20261224000000_roles_classes.sql'))

  for (const [name, id] of Object.entries(ids)) {
    await db.exec(
      `insert into auth.users values ('${id}', '${name}@example.com', '{"role":"teacher"}')`
    )
  }
  await db.exec(`
    insert into public.schools (id, name) values
      ('aaaaaaaa-0000-0000-0000-000000000000', 'SMP A'),
      ('bbbbbbbb-0000-0000-0000-000000000000', 'SMP B');
    update public.profiles set role = 'teacher', school_id = 'aaaaaaaa-0000-0000-0000-000000000000'
      where id = '${ids.guru}';
    update public.profiles set role = 'teacher', school_id = 'bbbbbbbb-0000-0000-0000-000000000000'
      where id = '${ids.otherGuru}';
    update public.profiles set role = 'viewer' where id = '${ids.viewer}';
  `)

  const create = async (teacher: User) =>
    (await run<{ id: string }>(teacher, `select public.create_class('Kelas 7') as id`))[0].id
  classId = await create('guru')
  otherClassId = await create('otherGuru')

  const join = async (student: User, teacher: User, id: string) => {
    const [{ code }] = await run<{ code: string }>(
      teacher,
      `select code from public.class_codes where class_id = '${id}'`
    )
    await run(student, `select public.join_class(' ${code.toLowerCase()} ')`)
  }
  await join('ani', 'guru', classId)
  await join('budi', 'otherGuru', otherClassId)

  for (const student of ['ani', 'budi'] as const) {
    const actions = [
      ...Array(5).fill('clean_waste'),
      ...Array(3).fill('plant_tree'),
    ]
    await run(
      student,
      `select public.submit_attempt(gen_random_uuid(), 'west-java', 1, 'normal',
         '{${actions.join(',')}}', 60, 'completed')`
    )
    await run(student, 'select public.claim_achievements()')
  }
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('students', () => {
  it('start as students whatever their user metadata says', async () => {
    const [profile] = await run(
      'ani',
      `select role, school_id from public.profiles where id = '${ids.ani}'`
    )
    expect(profile).toEqual({ role: 'student', school_id: null })
  })

  it.each([
    ['profiles', 'id'],
    ['user_progress', 'user_id'],
    ['mission_results', 'user_id'],
    ['mission_attempts', 'user_id'],
    ['user_achievements', 'user_id'],
  ])('read only their own rows in %s', async (table, column) => {
    expect(await visibleIds('ani', table, column)).toEqual([ids.ani])
  })

  it('see their own class and membership, but not the join code', async () => {
    expect(await visibleIds('ani', 'classes', 'id')).toEqual([classId])
    expect(await visibleIds('ani', 'class_members', 'student_id')).toEqual([ids.ani])
    expect(await visibleIds('ani', 'class_codes', 'class_id')).toEqual([])
  })

  it.each([
    `update public.profiles set role = 'teacher'`,
    `insert into public.profiles (id, username, role) values (gen_random_uuid(), 'x', 'admin')`,
    `insert into public.class_members (class_id, student_id) values (gen_random_uuid(), '${ids.ani}')`,
    `update public.classes set teacher_id = '${ids.ani}'`,
    `insert into public.schools (name) values ('Palsu')`,
  ])('cannot write directly: %s', async (sql) => {
    await expect(run('ani', sql)).rejects.toThrow(/permission denied/)
  })

  it('cannot create a class', async () => {
    await expect(run('ani', `select public.create_class('x')`)).rejects.toThrow(/Only a teacher/)
  })

  it('cannot join with a wrong code', async () => {
    await expect(run('ani', `select public.join_class('NOPE')`)).rejects.toThrow(/Unknown class code/)
  })

  it('cannot remove another student', async () => {
    await expect(
      run('ani', `select public.remove_class_member('${otherClassId}', '${ids.budi}')`)
    ).rejects.toThrow(/Not allowed/)
  })
})

describe('teachers', () => {
  it.each([
    ['user_progress', 'user_id'],
    ['mission_results', 'user_id'],
    ['mission_attempts', 'user_id'],
    ['user_achievements', 'user_id'],
  ])('read %s of their own students only', async (table, column) => {
    expect(await visibleIds('guru', table, column)).toEqual([ids.ani])
  })

  it('see only their own profile and students, classes and school', async () => {
    expect(await visibleIds('guru', 'profiles', 'id')).toEqual([ids.ani, ids.guru])
    expect(await visibleIds('guru', 'classes', 'id')).toEqual([classId])
    expect(await visibleIds('guru', 'class_codes', 'class_id')).toEqual([classId])
    expect(await run('guru', 'select name from public.schools')).toEqual([{ name: 'SMP A' }])
  })

  it('cannot remove students from another teacher', async () => {
    await expect(
      run('guru', `select public.remove_class_member('${otherClassId}', '${ids.budi}')`)
    ).rejects.toThrow(/Not allowed/)
  })

  it('cannot join a class as a student', async () => {
    await expect(run('guru', `select public.join_class('NOPE')`)).rejects.toThrow(/Only a student/)
  })
})

describe('others', () => {
  it('viewers read no individual data', async () => {
    expect(await visibleIds('viewer', 'user_progress', 'user_id')).toEqual([])
    expect(await visibleIds('viewer', 'class_members', 'student_id')).toEqual([])
    expect(await visibleIds('viewer', 'profiles', 'id')).toEqual([ids.viewer])
  })

  it.each(['schools', 'classes', 'class_codes', 'class_members'])(
    'guests cannot read %s',
    async (table) => {
      await expect(run('anon', `select * from public.${table}`)).rejects.toThrow(/permission denied/)
    }
  )

  it('guests cannot call class functions', async () => {
    await expect(run('anon', `select public.join_class('x')`)).rejects.toThrow(/permission denied/)
  })
})

// These change the data set up above, so they run last.
describe('losing access', () => {
  it('ends when a student leaves the class', async () => {
    await run('budi', `select public.remove_class_member('${otherClassId}', '${ids.budi}')`)
    expect(await visibleIds('otherGuru', 'user_progress', 'user_id')).toEqual([])
  })

  it('ends when the teacher role is removed', async () => {
    await db.exec(`update public.profiles set role = 'student' where id = '${ids.guru}'`)
    expect(await visibleIds('guru', 'user_progress', 'user_id')).toEqual([])
    expect(await visibleIds('guru', 'class_codes', 'class_id')).toEqual([])
    expect(await visibleIds('guru', 'classes', 'id')).toEqual([])
  })
})
