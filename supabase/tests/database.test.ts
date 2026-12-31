// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';

const OWNER = '00000000-0000-0000-0000-000000000001';
const STRANGER = '00000000-0000-0000-0000-000000000002';
const THIRD = '00000000-0000-0000-0000-000000000003';
const MIGRATIONS = new URL('../migrations/', import.meta.url);

let db: PGlite;

/** 重現 Supabase 的角色、auth.uid() 與預設權限。 */
const SUPABASE_STUB = `
  create role anon;
  create role authenticated;
  create schema auth;
  grant usage on schema auth, public to anon, authenticated;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  insert into auth.users values
    ('${OWNER}', 'owner@example.com', '{"full_name": "主揪"}'),
    ('${STRANGER}', 'editor@example.com', '{"full_name": "小幫手"}'),
    ('${THIRD}', 'third@example.com', null);
  alter default privileges in schema public
    grant all on tables to anon, authenticated;
  alter default privileges in schema public
    grant execute on functions to anon, authenticated;
`;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
});

beforeEach(() => db.exec('begin'));
afterEach(() => db.exec('rollback; reset role;'));

async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows;
}

async function value<T>(sql: string, params: unknown[] = []): Promise<T> {
  return Object.values((await rows<Record<string, T>>(sql, params))[0])[0];
}

/** 錯誤會中止交易，用 savepoint 還原後繼續測試。 */
async function expectError(message: string, sql: string, params: unknown[] = []) {
  await db.exec('savepoint before_error');
  await expect(db.query(sql, params)).rejects.toThrow(message);
  await db.exec('rollback to before_error');
}

async function signIn(uid: string) {
  await db.exec(`reset role; select set_config('test.uid', '${uid}', true); set role authenticated;`);
}

async function signOut() {
  await db.exec(`reset role; select set_config('test.uid', '', true); set role anon;`);
}

interface SlotInput {
  slotNo: number;
  draftTeam: number;
  playerId: string | null;
  bindGroup: number | null;
}

async function setup(playerCount = 18) {
  await signIn(OWNER);
  await rows('select create_group($1, $2)', ['週五場', 'friday']);
  const group = await value<string>('select id from groups');
  const players: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    players.push(
      await value<string>(
        'insert into players (group_id, name, gender) values ($1, $2, $3) returning id',
        [group, `球員${i}`, i < 3 ? 'F' : 'M'],
      ),
    );
  }
  await rows('select create_game($1, $2)', [group, '2026-12-28']);
  const game = await value<string>('select id from games');
  const slots: SlotInput[] = Array.from({ length: 18 }, (_, i) => ({
    slotNo: i + 1,
    draftTeam: Math.floor(i / 6) + 1,
    playerId: players[i] ?? null,
    bindGroup: null,
  }));
  return { group, game, players, slots };
}

const start = (game: string, slots: unknown) =>
  rows('select start_first_round($1, $2::jsonb)', [game, JSON.stringify(slots)]);
const draft = (game: string, slots: unknown) =>
  value<number>('select save_round_draft($1, $2::jsonb)', [game, JSON.stringify(slots)]);
const save = (round: string, set: number, home: number, away: number, reset = false) =>
  rows('select save_set_score($1, $2, $3, $4, $5)', [round, set, home, away, reset]);
const roundId = (no: number) => value<string>('select id from rounds where round_no = $1', [no]);

async function playRound(no: number) {
  const round = await roundId(no);
  await save(round, 1, 25, 20);
  await save(round, 2, 22, 25);
  await save(round, 3, 25, 23);
}

describe('權限', () => {
  it('其他帳號看不到、也不能操作別人的場', async () => {
    const { group, game, slots } = await setup();
    await start(game, slots);
    const round = await roundId(1);
    await signIn(STRANGER);
    for (const table of ['groups', 'group_members', 'players', 'games', 'game_players',
      'rounds', 'round_teams', 'round_slots', 'sets', 'set_slots', 'game_player_points']) {
      expect(await rows(`select * from ${table}`), table).toEqual([]);
    }
    await expectError('row-level security', "insert into players (group_id, name, gender) values ($1, 'x', 'M')", [group]);
    await expectError('NOT_ALLOWED', "select create_game($1, '2026-12-29')", [group]);
    await expectError('NOT_ALLOWED', 'select save_set_score($1, 1, 25, 20)', [round]);
    await expectError('NOT_ALLOWED', 'select finish_game($1)', [game]);
    await expectError('NOT_ALLOWED', 'select reset_draw($1)', [round]);
    await expectError('NOT_ALLOWED', 'select save_round_lineup($1, $2::jsonb)', [round, JSON.stringify(slots)]);
    await expectError('NOT_ALLOWED', 'select save_round_draft($1, $2::jsonb)', [game, JSON.stringify(slots)]);
  });

  it('未登入者不能讀資料表或呼叫任何函式', async () => {
    const { group } = await setup();
    await signOut();
    await expectError('permission denied', 'select * from groups');
    await expectError('permission denied', 'select * from game_player_points');
    await expectError('permission denied', 'select * from set_slots');
    await expectError('permission denied', "select create_group('x', 'xyz')");
    await expectError('permission denied', 'select is_group_member($1)', [group]);
  });

  it('擁有者也不能繞過函式直接改活動資料', async () => {
    const { game } = await setup();
    await expectError('permission denied', "update games set status = 'finished'");
    await expectError('permission denied', 'delete from players');
    await expectError('permission denied', 'delete from set_slots');
    await expectError('permission denied', "update groups set name = 'x'");
    await expectError('permission denied', "select lock_game($1, 'setup')", [game]);
    await expectError('permission denied', "select write_round_slots($1, $1, $1, '[]')", [game]);
    await expectError('permission denied', "select * from parse_round_slots('[]')");
  });

  it('函式裡的 update、delete 都有 where，否則 Supabase 的 API 連線會拒絕', async () => {
    const functions = await rows<{ proname: string; prosrc: string }>(
      `select proname, prosrc from pg_proc where pronamespace = 'public'::regnamespace`,
    );
    const unsafe = functions.flatMap(({ proname, prosrc }) =>
      prosrc
        .replace(/--.*$/gm, '')
        .split(';')
        .filter((sql) => /\b(delete\s+from|update\s+[\w.]+\s+set)\b/i.test(sql))
        .filter((sql) => !/\bwhere\b/i.test(sql))
        .map(() => proname),
    );
    expect(functions.length).toBeGreaterThan(10);
    expect(unsafe).toEqual([]);
  });

  it('所有資料表都啟用 RLS', async () => {
    expect(
      await rows(`select relname from pg_class
        where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`),
    ).toEqual([]);
  });
});

describe('建立場與活動', () => {
  it('檢查名稱、網址 ID、重複與數量上限', async () => {
    await signIn(OWNER);
    await expectError('INVALID_NAME', "select create_group('  ', 'abc')");
    await expectError('INVALID_SLUG', "select create_group('場', 'A B')");
    for (let i = 0; i < 5; i++) await rows('select create_group($1, $2)', ['場', `slug-${i}`]);
    await expectError('GROUP_LIMIT', "select create_group('場', 'slug-9')");
    await signIn(STRANGER);
    await expectError('SLUG_TAKEN', "select create_group('場', 'slug-0')");
  });

  it('同時只能有一個進行中的活動，編號遞增', async () => {
    const { group, game, slots } = await setup();
    await expectError('GAME_IN_PROGRESS', "select create_game($1, '2026-12-29')", [group]);
    await start(game, slots);
    await expectError('WRONG_GAME_STATUS', 'select cancel_game($1)', [game]);
    await rows('select finish_game($1)', [game]);
    expect(await value("select create_game($1, '2026-12-29')", [group])).toBe(2);
    await expectError('GAME_IN_PROGRESS', 'select reopen_game($1)', [game]);
    await rows("select cancel_game((select id from games where status = 'setup'))");
    await rows('select reopen_game($1)', [game]);
    expect(await value('select status from games')).toBe('active');
  });
});

describe('球員改名', () => {
  it('過去和進行中的活動一起更新姓名和性別，其他人和積分不變', async () => {
    const { group, game, players, slots } = await setup();
    await start(game, slots);
    await playRound(1);
    await rows('select finish_game($1)', [game]);
    await rows("select create_game($1, '2026-12-29')", [group]);
    const next = await value<string>('select id from games where game_no = 2');
    await start(next, slots);
    const points = () => rows('select round_no, points from game_player_points order by game_player_id, round_no');
    const before = await points();

    await rows("update players set name = '新名字', gender = 'F' where id = $1", [players[5]]);
    expect(
      await rows('select display_name, gender from game_players where player_id = $1', [players[5]]),
    ).toEqual([
      { display_name: '新名字', gender: 'F' },
      { display_name: '新名字', gender: 'F' },
    ]);
    expect(await value("select count(*)::int from game_players where display_name = '新名字'")).toBe(2);
    expect(await points()).toEqual(before);
  });

  it('其他場的人不能改名', async () => {
    const { game, players, slots } = await setup();
    await start(game, slots);
    await signIn(STRANGER);
    await rows("update players set name = 'x' where id = $1", [players[0]]);
    await signIn(OWNER);
    expect(await value("select count(*)::int from game_players where display_name = 'x'")).toBe(0);
    await expectError('permission denied', "update game_players set display_name = 'x'");
  });
});

describe('活動名稱', () => {
  it('可以選未來的日期，文字選填、去頭尾空白，最多 20 個字', async () => {
    const { group, game } = await setup();
    expect(await value('select title from games')).toBe('');
    await rows('select cancel_game($1)', [game]);
    await expectError('INVALID_TITLE', "select create_game($1, '2027-01-03', $2)", [group, '字'.repeat(21)]);
    await rows("select create_game($1, '2027-01-03', $2)", [group, '  新年場 ']);
    expect(await rows('select play_date::text, title from games')).toEqual([
      { play_date: '2027-01-03', title: '新年場' },
    ]);
  });

  it('日期只接受 2000 到 2099 年，不能是 infinity', async () => {
    const { group, game } = await setup();
    await rows('select cancel_game($1)', [game]);
    for (const date of ['infinity', '-infinity', '10000-01-01', '2100-01-01', '1999-12-31']) {
      await expectError('games_play_date_check', 'select create_game($1, $2)', [group, date]);
    }
    expect(await rows('select id from games')).toEqual([]);
    for (const date of ['2000-01-01', '2099-12-31']) {
      await rows('select create_game($1, $2)', [group, date]);
      expect(await value('select play_date::text from games')).toBe(date);
      await rows('select cancel_game((select id from games))');
    }
  });
});

describe('數量上限', () => {
  const ADD_PLAYERS = `insert into players (group_id, name, gender)
    select $1, '新' || i, 'M' from generate_series(1, $2::int) as i`;

  it('球員姓名 1 到 12 個字，新增和改名都檢查，不能用空白繞過', async () => {
    const { group, players } = await setup();
    const add = "insert into players (group_id, name, gender) values ($1, $2, 'M')";
    await rows(add, [group, '一二三四五六七八九十甲乙']);
    for (const name of ['', '一二三四五六七八九十甲乙丙', `a${' '.repeat(12)}`]) {
      await expectError('players_name_check', add, [group, name]);
      await expectError('players_name_check', 'update players set name = $2 where id = $1', [players[0], name]);
    }
  });

  it('每個場最多 100 位球員，批次新增也不能超過，其他場不受影響', async () => {
    const { group, players } = await setup();
    await expectError('PLAYER_LIMIT', ADD_PLAYERS, [group, 83]);
    await rows(ADD_PLAYERS, [group, 82]);
    await expectError('PLAYER_LIMIT', "insert into players (group_id, name, gender) values ($1, '多的', 'M')", [group]);
    await rows("update players set name = '改名' where id = $1", [players[0]]);

    await rows("select create_group('週日場', 'sunday')");
    const other = await value<string>("select id from groups where slug = 'sunday'");
    await rows(ADD_PLAYERS, [other, 1]);
    expect(await value('select count(*)::int from players where group_id = $1', [group])).toBe(100);
  });

  it('每個場最多 100 場活動，刪除後可以再建立', async () => {
    const { group, game } = await setup();
    await rows('select cancel_game($1)', [game]);
    await db.exec('reset role');
    await rows(`insert into games (group_id, game_no, play_date, status)
      select $1, i, '2026-12-28', 'finished' from generate_series(1, 100) as i`, [group]);
    await signIn(OWNER);
    const create = "select create_game($1, '2026-12-29')";
    await expectError('GAME_LIMIT', create, [group]);
    await rows('select delete_game(id) from games where game_no = 1');
    expect(await value(create, [group])).toBe(101);
  });
});

describe('刪除活動', () => {
  it('只能刪除已結束的活動，紀錄一起刪除，常用球員和其他活動保留', async () => {
    const { group, game, slots } = await setup();
    await start(game, slots);
    await playRound(1);
    await draft(game, slots);
    await expectError('WRONG_GAME_STATUS', 'select delete_game($1)', [game]);
    await rows('select finish_game($1)', [game]);
    await rows("select create_game($1, '2026-12-29')", [group]);

    await signIn(STRANGER);
    await expectError('NOT_ALLOWED', 'select delete_game($1)', [game]);
    await signIn(OWNER);
    const players = await value('select count(*)::int from players');
    await rows('select delete_game($1)', [game]);

    expect(await rows('select game_no from games')).toEqual([{ game_no: 2 }]);
    for (const table of ['game_players', 'rounds', 'round_teams', 'round_slots', 'sets', 'set_slots']) {
      expect(await value(`select count(*)::int from ${table}`), table).toBe(0);
    }
    expect(await value('select count(*)::int from players')).toBe(players);
  });
});

describe('個人抽', () => {
  const draw = (round: string, slot: number, card: number, teams: number[]) =>
    value<string>('select draw_slot($1, $2, $3, $4)', [round, slot, card, teams]);
  const DRAW = 'select draw_slot($1, $2, $3, $4)';

  /** 第 2 輪，1、2 號位綁定。teams 是目前 18 個位置的隊伍。 */
  async function setupDraw() {
    const { game, slots } = await setup();
    await start(game, slots);
    await playRound(1);
    await draft(game, slots.map((s) => (s.slotNo <= 2 ? { ...s, bindGroup: 1 } : s)));
    return { game, slots, round: await roundId(2), teams: slots.map((s) => s.draftTeam) };
  }
  const swap = (teams: number[], a: number, b: number) =>
    teams.map((team, i) => (i === a - 1 ? teams[b - 1] : i === b - 1 ? teams[a - 1] : team));

  it('綁定的人一起抽，其他人可以換到別隊，全部抽完才能確認', async () => {
    const { round, teams: initial } = await setupDraw();
    const label = await draw(round, 1, 2, initial);
    expect(await rows('select slot_no, card_no from round_slots where card_no is not null order by 1'))
      .toEqual([{ slot_no: 1, card_no: 2 }, { slot_no: 2, card_no: 2 }]);

    const teams = swap(initial, 3, 9);
    const drawn = new Map([[1, label], [2, label]]);
    for (let slot = 3; slot <= 18; slot++) {
      await expectError('DRAW_INCOMPLETE', 'select confirm_draw($1)', [round]);
      drawn.set(slot, await draw(round, slot, slot, teams));
    }
    expect(drawn.get(9)).toBe(label);
    expect(drawn.get(3)).not.toBe(label);
    const saved = await rows<{ slot_no: number; label: string }>(
      `select s.slot_no, t.label from round_slots s join round_teams t using (round_id, draft_team)
       where s.round_id = $1 order by 1`,
      [round],
    );
    expect(saved.map((row) => row.label)).toEqual(saved.map((row) => drawn.get(row.slot_no)));
    await rows('select confirm_draw($1)', [round]);
    await playRound(2);
    await expectError('NOT_DRAWING', DRAW, [round, 3, 3, teams]);
  });

  it('已抽的人不能換隊或重抽，同一張卡不能抽兩次', async () => {
    const { round, teams } = await setupDraw();
    await draw(round, 3, 5, teams);
    await expectError('DRAW_CHANGED', DRAW, [round, 3, 6, teams]);
    await expectError('DRAW_CHANGED', DRAW, [round, 4, 5, teams]);
    await expectError('DRAW_CHANGED', DRAW, [round, 4, 6, swap(teams, 3, 9)]);
    await expectError('DRAW_CHANGED', DRAW, [round, 99, 6, teams]);
    await expectError('INVALID_BINDING', DRAW, [round, 4, 6, swap(teams, 1, 9)]);
    await expectError('INVALID_SLOTS', DRAW, [round, 4, 6, teams.map(() => 1)]);
    await expectError('INVALID_SLOTS', DRAW, [round, 4, 6, null]);
    await expectError('INVALID_SLOTS', DRAW, [round, 4, null, teams]);
    // 綁定組的卡片編號獨立，可以和個人的重複
    await draw(round, 2, 5, teams);
  });

  it('隊伍陣列必須是一維、從 1 開始，否則不改動名單', async () => {
    const { round, teams } = await setupDraw();
    const LINEUP = 'select slot_no, draft_team, card_no from round_slots where round_id = $1 order by 1';
    const before = await rows(LINEUP, [round]);
    const list = teams.join(',');
    for (const array of [`[10:27]={${list}}`, `[0:17]={${list}}`, `{${teams.map((t) => `{${t}}`).join(',')}}`]) {
      await expectError('INVALID_SLOTS', `select draw_slot($1, 3, 3, '${array}'::int[])`, [round]);
    }
    expect(await rows(LINEUP, [round])).toEqual(before);
  });

  it('兩種方式不能混用，重抽後可以換方式', async () => {
    const { game, slots, round, teams } = await setupDraw();
    await rows('select draw_card($1, 1, 1)', [round]);
    await expectError('DRAW_CHANGED', DRAW, [round, 3, 3, teams]);
    await rows('select reset_draw($1)', [round]);
    await draw(round, 3, 3, teams);
    await expectError('TEAM_ALREADY_DRAWN', 'select draw_card($1, 1, 1)', [round]);
    await expectError('DRAW_STARTED', 'select save_round_draft($1, $2::jsonb)', [game, JSON.stringify(slots)]);
    await rows('select reset_draw($1)', [round]);
    expect(await value('select count(card_no)::int from round_slots')).toBe(0);
    for (const n of [1, 2, 3]) await rows('select draw_card($1, $2, $2)', [round, n]);
    await rows('select confirm_draw($1)', [round]);
  });

  it('其他帳號不能抽', async () => {
    const { round, teams } = await setupDraw();
    await signIn(STRANGER);
    await expectError('NOT_ALLOWED', DRAW, [round, 3, 3, teams]);
  });
});

describe('副主揪', () => {
  const invite = (group: string) => value<string>('select create_invite($1)', [group]);
  const accept = (token: string) => value<string>('select accept_invite($1)', [token]);

  it('接受邀請後可以管理活動，連結只能用一次', async () => {
    const { group, game, slots } = await setup();
    const token = await invite(group);

    await signIn(STRANGER);
    expect(await rows('select * from get_invite($1)', [token])).toEqual([
      { group_name: '週五場', slug: 'friday', is_member: false },
    ]);
    expect(await rows('select * from groups')).toEqual([]);
    expect(await accept(token)).toBe('friday');
    await start(game, slots);
    await playRound(1);
    await rows('select finish_game($1)', [game]);
    await rows('select reopen_game($1)', [game]);
    await rows('select finish_game($1)', [game]);
    await expectError('OWNER_ONLY', 'select delete_game($1)', [game]);
    await expectError('OWNER_ONLY', 'select create_invite($1)', [group]);
    await expectError('OWNER_ONLY', 'select remove_editor($1, $2)', [group, OWNER]);

    await signIn(THIRD);
    expect(await rows('select * from get_invite($1)', [token])).toEqual([]);
    await expectError('INVITE_INVALID', 'select accept_invite($1)', [token]);
  });

  it('重新產生或過期後，舊連結失效；已是成員不會用掉連結', async () => {
    const { group } = await setup();
    const old = await invite(group);
    const token = await invite(group);
    expect(await accept(token)).toBe('friday');
    expect(await value('select role from group_members')).toBe('owner');

    await signIn(STRANGER);
    await expectError('INVITE_INVALID', 'select accept_invite($1)', [old]);
    await expectError('permission denied', 'select * from group_invites');
    await db.exec(`reset role; update public.group_invites set expires_at = now();`);
    await signIn(STRANGER);
    await expectError('INVITE_INVALID', 'select accept_invite($1)', [token]);
  });

  it('主揪可以移除副主揪，副主揪可以自己離開，主揪不能被移除', async () => {
    const { group } = await setup();
    const list = () =>
      rows<{ name: string; email: string | null }>('select name, email from list_members($1)', [group]);
    for (const user of [STRANGER, THIRD]) {
      await signIn(OWNER);
      const token = await invite(group);
      await signIn(user);
      await accept(token);
    }
    expect((await list()).every((member) => member.email === null)).toBe(true);
    await expectError('OWNER_ONLY', 'select remove_editor($1, $2)', [group, STRANGER]);
    await rows('select remove_editor($1, $2)', [group, THIRD]);
    expect(await rows('select * from groups')).toEqual([]);
    await expectError('NOT_ALLOWED', 'select * from list_members($1)', [group]);

    await signIn(OWNER);
    expect(await list()).toEqual([
      { name: '主揪', email: 'owner@example.com' },
      { name: '小幫手', email: 'editor@example.com' },
    ]);
    await rows('select remove_editor($1, $2)', [group, STRANGER]);
    await rows('select remove_editor($1, $2)', [group, OWNER]);
    expect((await list()).map((member) => member.name)).toEqual(['主揪']);
  });

  /** 小幫手是週五場的副主揪，同時擁有自己的場。回傳自己的場。 */
  async function setupTwoGroups(group: string) {
    const token = await invite(group);
    await signIn(STRANGER);
    await accept(token);
    await rows("select create_group('週六場', 'saturday')");
    return value<string>("select id from groups where slug = 'saturday'");
  }

  it('同時管理兩個場的人不能把球員搬到另一個場', async () => {
    const { group, players } = await setup();
    const other = await setupTwoGroups(group);

    await expectError('permission denied', 'update players set group_id = $1 where group_id = $2', [other, group]);
    await expectError(
      'permission denied',
      `insert into players (id, group_id, name, gender) values ($1, $2, 'x', 'M')
       on conflict (id) do update set group_id = excluded.group_id`,
      [players[0], other],
    );
    expect(await value('select count(*)::int from players where group_id = $1', [group])).toBe(18);

    // 兩個場都仍然可以新增球員、改姓名和性別
    for (const id of [group, other]) {
      const player = await value<string>(
        "insert into players (group_id, name, gender) values ($1, '新球員', 'M') returning id",
        [id],
      );
      await rows("update players set name = '改名', gender = 'F' where id = $1", [player]);
      expect(await rows('select group_id, name, gender from players where id = $1', [player])).toEqual([
        { group_id: id, name: '改名', gender: 'F' },
      ]);
    }
  });

  it('之前被搬到別的場的球員改名時，不會改到原本場的活動', async () => {
    const { group, game, players, slots } = await setup();
    await start(game, slots);
    const other = await setupTwoGroups(group);
    // 重現加上欄位權限之前就已經被搬走的球員
    await db.exec(`reset role; update public.players set group_id = '${other}' where id = '${players[5]}';`);
    await signIn(OWNER);
    await rows('select remove_editor($1, $2)', [group, STRANGER]);

    await signIn(STRANGER);
    await rows("update players set name = 'x', gender = 'F' where id = $1", [players[5]]);
    expect(await value('select name from players where id = $1', [players[5]])).toBe('x');
    await signIn(OWNER);
    expect(
      await rows('select display_name, gender from game_players where player_id = $1', [players[5]]),
    ).toEqual([{ display_name: '球員5', gender: 'M' }]);
  });
});

describe('名單檢查', () => {
  it('拒絕不合法的位置、球員和綁定', async () => {
    const { game, slots } = await setup();
    const sql = 'select start_first_round($1, $2::jsonb)';
    const reject = (message: string, input: unknown) =>
      expectError(message, sql, [game, JSON.stringify(input)]);
    const edit = (index: number, change: Partial<SlotInput>) =>
      slots.map((slot, i) => (i === index ? { ...slot, ...change } : slot));

    await reject('INVALID_SLOTS', slots.slice(1));
    await reject('INVALID_SLOTS', {});
    await reject('INVALID_SLOTS', edit(0, { slotNo: 2 }));
    await reject('INVALID_SLOTS', edit(0, { draftTeam: 2 }));
    await reject('INVALID_SLOTS', edit(0, { playerId: slots[1].playerId }));
    await reject('PLAYER_NOT_IN_GROUP', edit(0, { playerId: OWNER }));
    await reject('INVALID_BINDING', edit(0, { bindGroup: 1 }));
    await reject('INVALID_BINDING', slots.map((s, i) => ({ ...s, bindGroup: i === 0 || i === 6 ? 1 : null })));
  });
});

describe('完整的一天', () => {
  it('17 人打三輪，積分正確，補位不計分', async () => {
    const { game, slots } = await setup(17);
    await start(game, slots);
    const sql = 'select save_round_draft($1, $2::jsonb)';
    await expectError('ROUND_NOT_DONE', sql, [game, JSON.stringify(slots)]);
    await playRound(1);

    for (const no of [2, 3]) {
      const bound = slots.map((s, i) => ({ ...s, bindGroup: i < 2 ? 1 : null }));
      expect(await draft(game, bound)).toBe(no);
      expect(await draft(game, bound)).toBe(no); // 重新分隊
      const round = await roundId(no);
      await rows('select draw_card($1, 3, 1)', [round]);
      await expectError('DRAW_STARTED', sql, [game, JSON.stringify(slots)]);
      await expectError('TEAM_ALREADY_DRAWN', 'select draw_card($1, 3, 2)', [round]);
      await expectError('unique', 'select draw_card($1, 1, 1)', [round]);
      await expectError('DRAW_INCOMPLETE', 'select confirm_draw($1)', [round]);
      await rows('select draw_card($1, 1, 2)', [round]);
      await rows('select draw_card($1, 2, 3)', [round]);
      await rows('select confirm_draw($1)', [round]);
      await playRound(no);
    }
    await rows('select finish_game($1)', [game]);
    await expectError('NOT_ALLOWED', 'select save_set_score($1, 1, 25, 1)', [await roundId(1)]);

    const totals = await rows<{ points: number; sets: number }>(
      `select sum(points)::int as points, sum(sets_played)::int as sets
       from game_player_points group by game_player_id`,
    );
    expect(totals).toHaveLength(17);
    expect(totals.every((t) => t.sets === 6)).toBe(true);
    // 每輪三隊共 50 + 43 + 47，每隊 6 人，扣掉補位的得分
    const vacancy = await value<number>(
      `select sum(case t.label when 'A' then 50 when 'B' then 43 else 47 end)::int
       from round_slots s join round_teams t using (round_id, draft_team)
       where s.game_player_id is null`,
    );
    expect(totals.reduce((sum, t) => sum + t.points, 0)).toBe(3 * 6 * 140 - vacancy);
  });

  it('改變第一局勝隊時，先確認再清空後兩局', async () => {
    const { game, slots } = await setup();
    await start(game, slots);
    const round = await roundId(1);
    await expectError('SET_NOT_READY', 'select save_set_score($1, 2, 25, 20)', [round]);
    await expectError('INVALID_SCORE', 'select save_set_score($1, 1, 20, 20)', [round]);
    await playRound(1);
    await expectError('WINNER_CHANGED', 'select save_set_score($1, 1, 20, 25)', [round]);
    await save(round, 1, 20, 25, true);
    expect(await rows('select set_no, away_label, home_score from sets order by set_no')).toEqual([
      { set_no: 1, away_label: 'B', home_score: 20 },
      { set_no: 2, away_label: 'B', home_score: null },
      { set_no: 3, away_label: 'A', home_score: null },
    ]);
  });

  it('確認隊伍前可以重抽，確認後不行', async () => {
    const { game, slots } = await setup();
    await start(game, slots);
    await expectError('NOT_DRAWING', 'select reset_draw($1)', [await roundId(1)]);
    await playRound(1);
    await draft(game, slots);
    const round = await roundId(2);
    const drawAll = async () => {
      for (const n of [1, 2, 3]) await rows('select draw_card($1, $2, $2)', [round, n]);
    };
    await drawAll();
    await rows('select reset_draw($1)', [round]);
    expect(
      await value('select count(label)::int + count(card_no)::int from round_teams where round_id = $1', [round]),
    ).toBe(0);
    expect(await value('select count(*)::int from round_slots where round_id = $1', [round])).toBe(18);
    await drawAll();
    await rows('select confirm_draw($1)', [round]);
    await expectError('NOT_DRAWING', 'select reset_draw($1)', [round]);
  });

  describe('對戰中調整名單', () => {
    const lineup = (round: string, slots: unknown, whole = false) =>
      rows('select save_round_lineup($1, $2::jsonb, $3)', [round, JSON.stringify(slots), whole]);
    const pointsOf = async (playerId: string) =>
      (
        await rows<{ points: number; sets_played: number }>(
          `select p.points, p.sets_played from game_player_points p
           join game_players gp on gp.id = p.game_player_id where gp.player_id = $1`,
          [playerId],
        )
      )[0];
    const swap = (slots: SlotInput[], a: number, b: number) =>
      slots.map((slot, i) => ({
        ...slot,
        playerId: slots[i === a ? b : i === b ? a : i].playerId,
      }));

    it('離開的人保留已得分數，換隊的人從下一局開始算', async () => {
      const { game, slots, players } = await setup();
      await start(game, slots);
      const round = await roundId(1);
      await save(round, 1, 25, 20);
      // 球員0（A）離開；球員1（A）和球員6（B）互換
      const changed = swap(slots, 1, 6).map((s, i) => (i === 0 ? { ...s, playerId: null } : s));
      await lineup(round, changed);
      await save(round, 2, 22, 25); // C 22：25 A
      await save(round, 3, 25, 23); // C 25：23 B
      expect(await pointsOf(players[0])).toEqual({ points: 25, sets_played: 1 });
      expect(await pointsOf(players[1])).toEqual({ points: 25 + 23, sets_played: 2 });
      expect(await pointsOf(players[6])).toEqual({ points: 20 + 25, sets_played: 2 });
      expect(await pointsOf(players[2])).toEqual({ points: 50, sets_played: 2 });

      // 更正第一局比分，仍依當時的名單
      await save(round, 1, 25, 10);
      expect((await pointsOf(players[6])).points).toBe(10 + 25);
      // 打完後只能整輪更正，更正後所有局都用新名單
      await expectError('ROUND_ALREADY_DONE', 'select save_round_lineup($1, $2::jsonb)', [round, JSON.stringify(slots)]);
      await lineup(round, slots, true);
      expect(await pointsOf(players[0])).toEqual({ points: 50, sets_played: 2 });
      expect((await pointsOf(players[1])).points).toBe(50);
    });

    it('連續換人時，每局各自保留當時的名單', async () => {
      const { game, slots, players } = await setup();
      await start(game, slots);
      const round = await roundId(1);
      await save(round, 1, 25, 20);
      await lineup(round, swap(slots, 0, 6));
      await save(round, 2, 22, 25);
      await lineup(round, slots);
      await save(round, 3, 25, 23);
      expect(await pointsOf(players[0])).toEqual({ points: 25, sets_played: 1 });
      expect(await pointsOf(players[6])).toEqual({ points: 20 + 25 + 23, sets_played: 3 });
    });

    it('抽籤前不能用，名單仍要通過檢查，清空的局改用目前名單', async () => {
      const { game, slots, players } = await setup();
      await start(game, slots);
      const round = await roundId(1);
      const sql = 'select save_round_lineup($1, $2::jsonb)';
      await expectError('INVALID_SLOTS', sql, [round, JSON.stringify(slots.slice(1))]);
      await save(round, 1, 25, 20);
      await save(round, 2, 22, 25);
      await lineup(round, swap(slots, 0, 6));
      await save(round, 1, 20, 25, true); // 勝隊改變，第二局清空
      expect(await value('select count(*)::int from set_slots where set_no = 2')).toBe(0);
      await save(round, 2, 22, 25); // C 22：25 B
      expect((await pointsOf(players[0])).points).toBe(20 + 25);
      await save(round, 3, 25, 23);
      await draft(game, slots);
      await expectError('ROUND_NOT_STARTED', sql, [await roundId(2), JSON.stringify(slots)]);
    });
  });
});
