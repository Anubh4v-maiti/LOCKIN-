import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const MIGRATION = readFileSync(
  join(process.cwd(), "supabase/migrations/20261023000000_init.sql"),
  "utf8",
);

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

const AUTH_STUBS = `
create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create role anon;
create role authenticated;
grant usage on schema auth to anon, authenticated;
`;

describe("LOCKIN database migration", () => {
  let db: PGlite;

  async function asUser(id: string) {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${id}', false); set role authenticated;`);
  }

  async function asSuperuser() {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
  }

  async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
    const result = await db.query<T>(sql, params);
    return result.rows[0];
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(AUTH_STUBS);
    await db.exec(MIGRATION);
    await db.exec(`
      insert into auth.users (id, email, raw_user_meta_data) values
        ('${USER_A}', 'alice@example.com', '{"display_name":"Alice","timezone":"Asia/Kolkata"}'),
        ('${USER_B}', 'bob@example.com', '{"display_name":"Bob"}');
    `);
  }, 60_000);

  afterAll(async () => {
    await db.close();
  });

  it("enables RLS and creates owner policies for every user table", async () => {
    const tables = await db.query<{ tablename: string; rowsecurity: boolean }>(
      "select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename",
    );
    expect(tables.rows).toHaveLength(18);
    expect(tables.rows.every((row) => row.rowsecurity)).toBe(true);

    const policies = await db.query<{ tablename: string; policies: number }>(
      "select tablename, count(*)::int as policies from pg_policies where schemaname = 'public' group by tablename",
    );
    expect(policies.rows).toHaveLength(18);
    expect(policies.rows.every((row) => row.policies >= 1)).toBe(true);
  });

  it("creates a profile automatically from auth metadata", async () => {
    const alice = await one<{ display_name: string; timezone: string; date_format: string }>(
      "select display_name, timezone, date_format from public.profiles where id = $1",
      [USER_A],
    );
    expect(alice).toMatchObject({
      display_name: "Alice",
      timezone: "Asia/Kolkata",
      date_format: "MMM d, yyyy",
    });
    const bob = await one<{ display_name: string; timezone: string }>(
      "select display_name, timezone from public.profiles where id = $1",
      [USER_B],
    );
    expect(bob).toMatchObject({ display_name: "Bob", timezone: "UTC" });
  });

  it("accepts every date format offered by the UI and rejects unknown formats", async () => {
    await asUser(USER_A);
    const updated = await one<{ date_format: string }>(
      "update public.profiles set date_format = 'MMM d' where id = $1 returning date_format",
      [USER_A],
    );
    expect(updated.date_format).toBe("MMM d");
    await expect(
      db.query("update public.profiles set date_format = 'YYYY/MM/DD' where id = $1", [USER_A]),
    ).rejects.toThrow();
    await db.query("update public.profiles set date_format = 'MMM d, yyyy' where id = $1", [USER_A]);
  });

  it("isolates rows by user and blocks ownership spoofing", async () => {
    await asUser(USER_A);
    const task = await one<{ id: string }>(
      "insert into public.daily_tasks (user_id, log_date, title, category, priority) values ($1, '2026-10-20', 'Alice private task', 'study', 'high') returning id",
      [USER_A],
    );

    await asUser(USER_B);
    const visible = await one<{ count: number }>("select count(*)::int as count from public.daily_tasks");
    expect(visible.count).toBe(0);
    const updates = await db.query("update public.daily_tasks set title = 'stolen' where id = $1", [task.id]);
    expect(updates.affectedRows).toBe(0);
    const deletes = await db.query("delete from public.daily_tasks where id = $1", [task.id]);
    expect(deletes.affectedRows).toBe(0);
    await expect(
      db.query("insert into public.daily_tasks (user_id, log_date, title) values ($1, '2026-10-20', 'spoof')", [USER_A]),
    ).rejects.toThrow();

    await asUser(USER_A);
    const still = await one<{ title: string }>("select title from public.daily_tasks where id = $1", [task.id]);
    expect(still.title).toBe("Alice private task");
  });

  it("keeps completed check-ins complete during later draft saves and persists quick-mode reflection data", async () => {
    await asUser(USER_A);
    await db.query(
      "select public.save_checkin('2026-10-22'::date, true, true, 4, 'Finished the draft', 'Started late', 'Start earlier', 'First note', true, 2000, 150, 250, 70, 30, true, 2500)",
    );

    const completed = await one<{ checkin_status: string; completed_at: string; notes: string }>(
      "select checkin_status, completed_at::text, notes from public.daily_logs where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(completed.checkin_status).toBe("complete");
    expect(completed.completed_at).toBeTruthy();
    expect(completed.notes).toBe("First note");

    const completedAt = completed.completed_at;
    const reflection = await one<{ rating: number; win: string; mistake: string }>(
      "select rating, win, mistake from public.daily_reflections where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(reflection).toMatchObject({ rating: 4, win: "Finished the draft", mistake: "Started late" });

    const nutrition = await one<{ calories: string; protein_g: string; source: string }>(
      "select calories::text, protein_g::text, source from public.nutrition_entries where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(nutrition).toMatchObject({ calories: "2000.0", protein_g: "150.0", source: "manual" });

    const water = await one<{ total_ml: number }>(
      "select total_ml from public.water_logs where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(water.total_ml).toBe(2500);

    // A partial save must not downgrade completion or clear completed_at.
    await db.query(
      "select public.save_checkin('2026-10-22'::date, false, true, 3, null, null, null, 'Second note', true, null, null, null, null, null, true, 2600)",
    );
    const afterDraft = await one<{ checkin_status: string; completed_at: string; notes: string }>(
      "select checkin_status, completed_at::text, notes from public.daily_logs where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(afterDraft.checkin_status).toBe("complete");
    expect(afterDraft.completed_at).toBe(completedAt);
    expect(afterDraft.notes).toBe("Second note");

    const reflectionAfter = await one<{ rating: number; win: string | null }>(
      "select rating, win from public.daily_reflections where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(reflectionAfter).toMatchObject({ rating: 3, win: null });

    const waterAfter = await one<{ total_ml: number }>(
      "select total_ml from public.water_logs where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(waterAfter.total_ml).toBe(2600);
    const events = await one<{ count: number }>(
      "select count(*)::int as count from public.water_events where user_id = $1 and log_date = '2026-10-22'",
      [USER_A],
    );
    expect(events.count).toBe(2);
  });

  it("adds, sets and undoes water transactionally", async () => {
    await asUser(USER_A);
    expect(await one<{ total: number }>("select public.add_water('2026-10-23'::date, 500) as total")).toEqual({ total: 500 });
    expect(await one<{ total: number }>("select public.add_water('2026-10-23'::date, 250) as total")).toEqual({ total: 750 });
    expect(await one<{ total: number }>("select public.undo_water('2026-10-23'::date) as total")).toEqual({ total: 500 });
    expect(await one<{ total: number }>("select public.set_water('2026-10-23'::date, 1200) as total")).toEqual({ total: 1200 });
    expect(await one<{ total: number }>("select public.undo_water('2026-10-23'::date) as total")).toEqual({ total: 500 });
    await expect(db.query("select public.add_water('2026-10-23'::date, 0)")).rejects.toThrow();
    await expect(db.query("select public.set_water('2026-10-23'::date, 30001)")).rejects.toThrow();
  });

  it("reorders only the caller's own tasks", async () => {
    await asUser(USER_A);
    const rows = await db.query<{ id: string }>(
      "insert into public.daily_tasks (user_id, log_date, title, position) values ($1, '2026-10-21', 'One', 0), ($1, '2026-10-21', 'Two', 1) returning id",
      [USER_A],
    );
    const [first, second] = rows.rows;
    await db.query("select public.reorder_tasks('2026-10-21'::date, array[$2::uuid, $1::uuid])", [first.id, second.id]);
    const ordered = await db.query<{ title: string; position: number }>(
      "select title, position from public.daily_tasks where user_id = $1 and log_date = '2026-10-21' order by position",
      [USER_A],
    );
    expect(ordered.rows).toEqual([
      { title: "Two", position: 0 },
      { title: "One", position: 1 },
    ]);

    await asUser(USER_B);
    await db.query("select public.reorder_tasks('2026-10-21'::date, array[$1::uuid])", [first.id]);
    await asUser(USER_A);
    const unchanged = await one<{ position: number }>(
      "select position from public.daily_tasks where id = $1",
      [first.id],
    );
    expect(unchanged.position).toBe(1);
  });

  it("prevents cross-owner habit completions with a composite foreign key", async () => {
    await asUser(USER_A);
    const habit = await one<{ id: string }>(
      "insert into public.habits (user_id, name, schedule_days) values ($1, 'Read', '{0,1,2,3,4,5,6}') returning id",
      [USER_A],
    );
    await db.query(
      "insert into public.habit_completions (user_id, habit_id, log_date, completed) values ($1, $2, '2026-10-20', true)",
      [USER_A, habit.id],
    );

    await asUser(USER_B);
    await expect(
      db.query(
        "insert into public.habit_completions (user_id, habit_id, log_date, completed) values ($1, $2, '2026-10-20', true)",
        [USER_B, habit.id],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into public.career_milestones (user_id, goal_id, title) values ($1, $2, 'spoof')",
        [USER_A, USER_A],
      ),
    ).rejects.toThrow();
  });

  it("gives anonymous visitors no table access", async () => {
    await db.exec("reset role; set role anon;");
    await expect(db.query("select count(*) from public.daily_tasks")).rejects.toThrow();
    await asSuperuser();
  });

  it("deletes only the calling account and cascades every owned record", async () => {
    await asSuperuser();
    const before = await db.query<{ table_name: string; count: number }>(`
      select 'daily_tasks' as table_name, count(*)::int from public.daily_tasks where user_id = '${USER_A}'
      union all select 'daily_logs', count(*)::int from public.daily_logs where user_id = '${USER_A}'
      union all select 'water_logs', count(*)::int from public.water_logs where user_id = '${USER_A}'
      union all select 'habits', count(*)::int from public.habits where user_id = '${USER_A}'
    `);
    expect(before.rows.every((row) => row.count > 0)).toBe(true);

    await asUser(USER_A);
    await db.query("select public.delete_my_account()");
    await asSuperuser();

    const users = await db.query<{ count: number }>("select count(*)::int as count from auth.users");
    expect(users.rows[0].count).toBe(1);
    const remainingA = await db.query<{ count: number }>(`
      select count(*)::int as count from (
        select id from public.profiles where id = '${USER_A}'
        union all select id from public.daily_tasks where user_id = '${USER_A}'
        union all select id from public.daily_logs where user_id = '${USER_A}'
        union all select id from public.water_logs where user_id = '${USER_A}'
        union all select id from public.habits where user_id = '${USER_A}'
      ) rows
    `);
    expect(remainingA.rows[0].count).toBe(0);
    const bob = await one<{ display_name: string }>("select display_name from public.profiles where id = $1", [USER_B]);
    expect(bob.display_name).toBe("Bob");
  });
});
