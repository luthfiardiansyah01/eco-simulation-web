// @vitest-environment node
/**
 * The migrations and supabase/schema.sql are two ways to create the same
 * database. These tests build both on an embedded Postgres and compare them.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

const migrations = readdirSync(resolve(process.cwd(), 'supabase/migrations'))
  .filter((file) => file.endsWith('.sql'))
  .sort()

const BASELINE = '20261011000000_baseline.sql'

async function emptyProject() {
  const db = new PGlite()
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
  return db
}

async function migrate(db: PGlite, files = migrations) {
  for (const file of files) {
    try {
      await db.exec(read(`supabase/migrations/${file}`))
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`)
    }
  }
}

/** Everything that decides how the database behaves and who may use it. */
const CATALOG = {
  columns: `
    select table_name, column_name, data_type, udt_name, is_nullable, column_default
    from information_schema.columns where table_schema = 'public'`,
  constraints: `
    select conrelid::regclass::text as table_name, conname, pg_get_constraintdef(oid) as def
    from pg_constraint where connamespace = 'public'::regnamespace`,
  indexes: `select tablename, indexname, indexdef from pg_indexes where schemaname = 'public'`,
  rowSecurity: `
    select relname, relrowsecurity from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'`,
  policies: `select * from pg_policies where schemaname = 'public'`,
  tableGrants: `
    select table_name, grantee, privilege_type from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('PUBLIC', 'anon', 'authenticated')`,
  columnGrants: `
    select table_name, column_name, grantee, privilege_type
    from information_schema.role_column_grants
    where table_schema = 'public' and grantee in ('PUBLIC', 'anon', 'authenticated')`,
  functions: `
    select p.proname, pg_get_function_identity_arguments(p.oid) as args,
           pg_get_function_result(p.oid) as result, p.prosecdef, p.provolatile,
           p.proconfig,
           -- Comments and layout may differ between the two files.
           regexp_replace(regexp_replace(p.prosrc, '--[^\\n]*', '', 'g'), '\\s+', '', 'g') as body,
           has_function_privilege('anon', p.oid, 'execute') as anon_execute,
           has_function_privilege('authenticated', p.oid, 'execute') as user_execute
    from pg_proc p where p.pronamespace = 'public'::regnamespace`,
  triggers: `
    select tgname, pg_get_triggerdef(oid) as def from pg_trigger where not tgisinternal`,
  achievements: `
    select id, title, description, icon, condition_type, condition_value
    from public.achievements`,
  missionCatalog: `select * from public.mission_catalog`,
  lessonCatalog: `select * from public.lesson_catalog`,
}

async function snapshot(db: PGlite) {
  const result: Record<string, string[]> = {}
  for (const [name, query] of Object.entries(CATALOG)) {
    const { rows } = await db.query(query)
    result[name] = rows.map((row) => JSON.stringify(row)).sort()
  }
  return result
}

let fromSchema: PGlite
let fromMigrations: PGlite
let expected: Awaited<ReturnType<typeof snapshot>>

beforeAll(async () => {
  fromSchema = await emptyProject()
  await fromSchema.exec(read('supabase/schema.sql'))
  expected = await snapshot(fromSchema)
  fromMigrations = await emptyProject()
  await migrate(fromMigrations)
}, 60_000)

afterAll(async () => {
  await fromSchema.close()
  await fromMigrations.close()
})

describe('migrations', () => {
  it('build an empty database that matches schema.sql', async () => {
    expect(await snapshot(fromMigrations)).toEqual(expected)
  })

  it('give a new account a pseudonym and a profile', async () => {
    const id = '00000000-0000-0000-0000-000000000009'
    await fromMigrations.exec(
      `insert into auth.users (id, email) values ('${id}', 'nama.asli@example.com')`
    )
    const { rows } = await fromMigrations.query<{ username: string; role: string }>(
      `select username, role from public.profiles where id = '${id}'`
    )
    expect(rows[0].username).toMatch(/^Peneliti-[0-9a-f]{8}$/)
    expect(rows[0].role).toBe('student')
  })

  it('can run again without changing the database or usernames', async () => {
    const usernames = 'select id, username from public.profiles order by id'
    const before = (await fromMigrations.query(usernames)).rows
    await migrate(fromMigrations)
    expect(await snapshot(fromMigrations)).toEqual(expected)
    expect((await fromMigrations.query(usernames)).rows).toEqual(before)
  }, 60_000)

  it('leave an existing project untouched by the baseline', async () => {
    await migrate(fromSchema, [BASELINE])
    expect(await snapshot(fromSchema)).toEqual(expected)
  })

  it('can all be applied to a project created from schema.sql', async () => {
    await migrate(fromSchema)
    expect(await snapshot(fromSchema)).toEqual(expected)
  }, 60_000)
})
