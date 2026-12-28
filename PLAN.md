# VolleyShuffle 實作計畫

排球 play 場的三隊分隊、抽籤與積分網頁。18 人分三隊，每輪打三局，每輪結束依積分、性別、同隊紀錄和綁定重新分隊。

- GitHub repo：`volleyshuffle`
- 網址：`volleyshuffle.<你的網域>`
- 使用情境：球場邊、手機直式、單手操作

## 1. 名詞

| 中文 | 程式命名 | 說明 |
|---|---|---|
| 場 | `group` | 一個 play 場，有自己的網址 ID、球員和歷史 |
| 活動 | `game` | 某一天的一次開場，編號在場內遞增 |
| 輪 | `round` | 一次分隊，打三局。預設一天三輪 |
| 局 | `set` | 兩隊對戰一次 |
| 甲乙丙 | `draft_team` 1、2、3 | 抽籤前的暫時隊名 |
| ABC | `label` | 抽籤後的正式隊名 |
| 補位 | `game_player_id = null` | 沒有登記球員的位置 |

TypeScript 型別把一局命名為 `GameSet`，避免和內建的 `Set` 撞名。

## 2. 規則

### 2.1 對戰順序

| 局 | 對戰 |
|---|---|
| 1 | A vs B |
| 2 | C vs 第一局勝隊（連打） |
| 3 | C vs 第一局敗隊 |

每隊每輪打 2 局，所以全程出席的人局數相同，積分可以直接比較。

### 2.2 積分

- 隊伍該局得幾分，隊上每位球員就得幾分。例如 A 25：20 B，A 隊每人 +25，B 隊每人 +20。
- 積分從比分即時加總，不另存欄位。更正比分後，積分自動更新。
- 每次活動從 0 開始。
- 補位沒有積分，也不進排行。

### 2.3 分隊條件，依優先順序

1. 每隊 6 個位置，綁定的人一定同隊
2. 各隊女生人數差距最小
3. 各隊補位數差距最小
4. 三隊積分差距小，且少重複同隊

第一輪不跑分隊，由主揪依到場順序輸入。

### 2.4 更正比分

- 可以更正任何一局，直到活動結束。
- 更正第一局且**勝隊改變**時，第二、三局的對手也會變。若那兩局已有比分，先跳出確認，再清空重填。
- 更正前幾輪的比分只影響積分，不會重排已經分好的隊伍。

## 3. 權限

| 角色 | 登入 | 可以做什麼 |
|---|---|---|
| 擁有者 | Google | 全部，包含管理副主揪、重設分享碼 |
| 副主揪 | Google | 開活動、分隊、抽籤、記分 |
| 球員 | 免登入 | 用分享連結查看隊伍、比分、排行 |

場的 ID 只是網址的一部分，不是密碼。球員的連結使用另一組隨機分享碼，外流時可以重設。

## 4. 網址

| 路徑 | 畫面 |
|---|---|
| `/` | 介紹與登入，已登入則前往 `/groups` |
| `/groups` | 我的場 |
| `/groups/new` | 建立場 |
| `/g/:slug` | 場首頁：開活動、歷史活動 |
| `/g/:slug/players` | 常用球員 |
| `/g/:slug/settings` | 場名、副主揪、分享碼 |
| `/g/:slug/:no` | 活動入口，依狀態自動前往正確的步驟 |
| `/g/:slug/:no/setup` | 第一輪名單與隊伍 |
| `/g/:slug/:no/r/:round/prepare` | 下一輪分隊設定 |
| `/g/:slug/:no/r/:round/draw` | 分隊結果與抽籤 |
| `/g/:slug/:no/r/:round/sets` | 對戰表與比分 |
| `/g/:slug/:no/summary` | 當日總積分 |
| `/s/:code` | 球員唯讀：最新活動 |
| `/s/:code/:no` | 球員唯讀：指定活動 |

`/g/:slug` 的 `players`、`settings` 是固定路徑，`:no` 只接受數字。場 ID 限 3–30 個小寫英文、數字或連字號。

## 5. 整體流程

```text
登入 → 選擇或建立場 → 開活動
  → 第 1 輪：輸入名單並排進 A/B/C → 對戰與記分
  → 第 2 輪：調整名單和綁定 → 分隊 → 抽 ABC → 對戰與記分
  → 第 3 輪：同第 2 輪
  → 結束活動 → 當日總積分
```

三局都存檔後，才能進入下一輪。活動途中關掉網頁，再打開會回到目前的步驟。

## 6. 畫面

### 6.1 登入

- 一顆「使用 Google 登入」按鈕。
- 登入後回到原本要去的頁面。
- 沒有任何場時，直接前往建立場。

### 6.2 建立場

- 欄位：場名、網址 ID。
- 網址 ID 輸入時檢查格式，送出時檢查是否重複。
- 建立後前往場首頁。

### 6.3 場首頁

```text
週五排球 play
[ 繼續第 12 次活動 ]   ← 有進行中的活動才顯示
[ 開新活動 ]

歷史活動
#11  2026/12/18  18 人   >
#10  2026/12/11  17 人   >
```

- 開新活動時只填日期，預設今天，編號自動產生。
- 同一個場一次只能有一個進行中的活動。

### 6.4 第一輪名單與隊伍

```text
[ A 隊 3/6 ] [ B 隊 0/6 ] [ C 隊 0/6 ]   ← 點選目前要排的隊

A 隊
1 小安   2 阿哲   3 怡君
4 ＿＿   5 ＿＿   6 ＿＿

上次名單（點一下加入 A 隊）
[阿翔] [雅婷] [大維] [柏翰] ...
[ 搜尋常用球員 ]  [ + 新球員 ]

[ 開始第一輪 ]
```

- 自動列出上次活動的球員，依到場順序點名字，就排進目前選取的隊伍。
- 一隊滿 6 人，自動跳到下一個未滿的隊。
- 點已排入的名字可以移除或換隊。
- 新球員填姓名和性別，並存進常用球員。同場同名時要求改名。
- 沒點到的人不算出席，不需要另外刪除。
- 不足 18 人時顯示「尚有 N 個補位，仍要開始嗎？」。
- 草稿存在手機裡，重新整理不會消失。

### 6.5 對戰表與比分

```text
第 1 輪                      A vs B → C 上場

第 1 局
A 隊                  B 隊
小安、阿哲、怡君…      大維、阿翔、雅婷…
[ 25 ]                [ 20 ]
              [ 儲存比分 ]

第 2 局
C 隊                  等第一局勝隊
阿豪、冠宇、佳玲…      （儲存第一局後帶入）
```

- 比分用數字鍵盤輸入，必須是 0 以上的整數，不能平手。不限制 25 分，因為各場可能縮短賽制。
- 第一局儲存後，同時帶入第二、三局的對手。
- 已儲存的局顯示勝隊，並可更正。
- 三局完成後顯示本輪積分，以及「準備下一輪」和「結束活動」。

### 6.6 準備下一輪

```text
第 2 輪分隊設定
目前排行
1 小安 50   2 阿哲 50   3 怡君 50 ...

名單 17/18      [ 調整名單 ]
綁定
● 第 1 組：小安、怡君        [ 編輯 ]
[ + 新增綁定 ]

[ 開始分隊 ]
```

- 名單沿用上一輪。可以把人換掉、設為補位，或讓晚到的人補進空位。
- 綁定沿用上一輪，可以每輪增減。每組 2–6 人，一個人只能在一組，補位不能綁定。
- 離場的人自動移出綁定，剩 1 人的組自動解除。
- 綁定無法排進三隊時（例如 4、4、4、3 人四組），指出衝突並請主揪調整。
- 分隊時顯示進度，畫面不凍結。

### 6.7 分隊結果與抽籤

```text
甲隊  待抽籤    女 1  積分 280
小安、大維、阿豪…
乙隊  待抽籤    女 1  積分 280
丙隊  待抽籤    女 1  積分 280

[ 重新分隊 ]  [ 手動換人 ]

輪到甲隊，請選一張卡
 [ ? ]   [ ? ]   [ ? ]

[ 確認隊伍 ]
```

- 甲、乙、丙隊依序各點一張卡。翻開後，ABC 立刻填到上方的隊伍。
- 字母由資料庫在點卡時隨機產生並立刻存檔，重新整理也不能重抽。
- 開始抽第一張卡後，就不能重新分隊或換人。
- 手動換人會標示被拆散的綁定，確認後才套用。
- 性別無法平均時，說明原因，例如「2 位女生綁定同隊」。
- 三隊都抽完才能確認，確認後前往對戰表。

### 6.8 當日總積分

```text
第 12 次活動  2026/12/25     已結束

名次  姓名    R1   R2   R3   總分
1     小安    50   48   50   148
2     阿哲    50   45   47   142

[ 分享 ]  [ 複製文字 ]  [ 重新開啟 ]
```

- 同分並列名次。沒有出賽的輪次顯示「–」。
- 下方可展開每輪隊伍和 9 局比分。
- 「結束活動」前提示尚未填寫的局，沒填的局不計分。
- 結束後鎖定。要更正時，由主揪按「重新開啟」。
- 「複製文字」產生可貼到 LINE 的名次表。
- 活動保存當日姓名，之後球員改名不影響歷史。

### 6.9 球員唯讀頁

- 顯示目前隊伍、對戰表、比分和排行，沒有編輯按鈕。
- 每 10 秒更新一次，頁面在背景時暫停。

## 7. 技術棧

| 用途 | 選擇 |
|---|---|
| 前端 | Vite、React、TypeScript（strict） |
| 路由 | React Router |
| 狀態與資料 | Redux Toolkit、RTK Query |
| 後端 | Supabase：Postgres、Auth、RLS、RPC |
| UI | Tailwind CSS、shadcn/ui |
| 表單 | React Hook Form、Zod |
| 測試 | Vitest、Testing Library、Playwright |
| 部署 | Vercel |

狀態分工：

- **RTK Query**：所有資料庫資料。用 `fakeBaseQuery` 加 `queryFn` 包裝 supabase-js。
- **Redux slice**：`rosterDraft`、`bindingDraft`、`teamDraft`、`scoreDraft`，只放尚未送出的草稿。
- **localStorage**：以活動 ID 為 key 保存草稿，送出成功後清除。
- 不把伺服器資料複製到 slice。

## 8. 專案結構

```text
volleyshuffle/
├─ src/
│  ├─ app/            store、router、providers
│  ├─ domain/         純函式，不依賴 React 或 Supabase
│  │  ├─ balance/     balance.ts、cost.ts、balance.worker.ts
│  │  ├─ matchups.ts
│  │  ├─ points.ts
│  │  └─ types.ts
│  ├─ features/       auth、groups、players、game、roster、
│  │                  prepare、draw、sets、summary、share
│  ├─ shared/         ui、lib/supabase.ts、database.types.ts
│  └─ main.tsx
├─ supabase/migrations/
├─ e2e/
├─ vercel.json
└─ README.md
```

## 9. 資料庫

重點：

- `round_teams` 每輪固定三列，記錄甲乙丙各抽到哪個字母，字母不必在 18 個位置重複存。
- 前端可讀自己場的資料。活動進行中的寫入一律走 RPC，避免只寫入一半。
- 未登入者不能讀任何資料表，只能呼叫驗證分享碼的函式。

### 9.1 資料表、view、RLS

```sql
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,30}$'),
  name text not null,
  share_code text not null unique
    default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner', 'editor')),
  primary key (group_id, user_id)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  name text not null,
  gender text not null check (gender in ('M', 'F')),
  is_active boolean not null default true,
  unique (group_id, name)
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  game_no int not null,
  play_date date not null,
  status text not null default 'setup'
    check (status in ('setup', 'active', 'finished')),
  settings jsonb not null default
    '{"lastRoundWeight":5,"olderRoundWeight":2,"tolerance":3}',
  finished_at timestamptz,
  unique (group_id, game_no)
);
create unique index one_open_game_per_group
  on public.games (group_id) where status <> 'finished';

create table public.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games on delete cascade,
  player_id uuid not null references public.players,
  display_name text not null,
  gender text not null check (gender in ('M', 'F')),
  unique (game_id, player_id)
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games on delete cascade,
  round_no int not null check (round_no >= 1),
  status text not null default 'drawing'
    check (status in ('drawing', 'playing', 'done')),
  unique (game_id, round_no)
);

create table public.round_teams (
  round_id uuid not null references public.rounds on delete cascade,
  draft_team int not null check (draft_team between 1 and 3),
  label text check (label in ('A', 'B', 'C')),
  card_no int check (card_no between 1 and 3),
  primary key (round_id, draft_team),
  unique (round_id, label),
  unique (round_id, card_no)
);

create table public.round_slots (
  round_id uuid not null,
  slot_no int not null check (slot_no between 1 and 18),
  draft_team int not null,
  game_player_id uuid references public.game_players,
  bind_group int,
  primary key (round_id, slot_no),
  unique (round_id, game_player_id),
  foreign key (round_id, draft_team)
    references public.round_teams on delete cascade,
  check (bind_group is null or game_player_id is not null)
);

create table public.sets (
  round_id uuid not null references public.rounds on delete cascade,
  set_no int not null check (set_no between 1 and 3),
  home_label text not null check (home_label in ('A', 'B', 'C')),
  away_label text not null check (away_label in ('A', 'B', 'C')),
  home_score int check (home_score >= 0),
  away_score int check (away_score >= 0),
  primary key (round_id, set_no),
  check (home_label <> away_label),
  check ((home_score is null) = (away_score is null)),
  check (home_score <> away_score)
);

create view public.game_player_points
with (security_invoker = true) as
select
  gp.game_id,
  gp.id as game_player_id,
  gp.display_name,
  r.round_no,
  coalesce(sum(case when st.home_label = rt.label
    then st.home_score else st.away_score end), 0)::int as points,
  count(st.set_no)::int as sets_played
from public.game_players gp
join public.round_slots rs on rs.game_player_id = gp.id
join public.rounds r on r.id = rs.round_id
join public.round_teams rt
  on rt.round_id = rs.round_id and rt.draft_team = rs.draft_team
left join public.sets st
  on st.round_id = rs.round_id
  and rt.label in (st.home_label, st.away_label)
  and st.home_score is not null
group by gp.id, r.id;

create function public.is_group_member(gid uuid)
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid())
  );
$$;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.players enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
alter table public.rounds enable row level security;
alter table public.round_teams enable row level security;
alter table public.round_slots enable row level security;
alter table public.sets enable row level security;

create policy read_groups on public.groups for select to authenticated
  using (public.is_group_member(id));
create policy read_members on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
create policy read_players on public.players for select to authenticated
  using (public.is_group_member(group_id));
create policy add_players on public.players for insert to authenticated
  with check (public.is_group_member(group_id));
create policy edit_players on public.players for update to authenticated
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));
create policy read_games on public.games for select to authenticated
  using (public.is_group_member(group_id));

-- 以下子查詢同樣受上層資料表的 RLS 限制
create policy read_game_players on public.game_players
  for select to authenticated
  using (exists (select 1 from public.games gm where gm.id = game_id));
create policy read_rounds on public.rounds for select to authenticated
  using (exists (select 1 from public.games gm where gm.id = game_id));
create policy read_round_teams on public.round_teams
  for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
create policy read_round_slots on public.round_slots
  for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
create policy read_sets on public.sets for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update on public.players to authenticated;
```

### 9.2 核心 RPC：抽籤與記分

```sql
create function public.assert_round_editor(p_round uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  if not exists (
    select 1 from public.rounds r
    join public.games gm on gm.id = r.game_id
    where r.id = p_round and gm.status = 'active'
      and public.is_group_member(gm.group_id)
  ) then
    raise exception 'NOT_ALLOWED';
  end if;
end;
$$;

create function public.draw_card(p_round uuid, p_card int)
returns text language plpgsql security definer
set search_path = '' as $$
declare
  v_status text;
  v_team int;
  v_label text;
begin
  perform public.assert_round_editor(p_round);
  select status into v_status from public.rounds
    where id = p_round for update;
  if v_status <> 'drawing' then
    raise exception 'NOT_DRAWING';
  end if;

  select min(draft_team) into v_team from public.round_teams
    where round_id = p_round and label is null;
  if v_team is null then
    raise exception 'ALL_DRAWN';
  end if;

  select l into v_label
  from unnest(array['A', 'B', 'C']) as l
  where not exists (
    select 1 from public.round_teams t
    where t.round_id = p_round and t.label = l
  )
  order by random() limit 1;

  update public.round_teams set label = v_label, card_no = p_card
    where round_id = p_round and draft_team = v_team;
  return v_label;
end;
$$;

create function public.confirm_draw(p_round uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.assert_round_editor(p_round);
  perform 1 from public.rounds
    where id = p_round and status = 'drawing' for update;
  if not found then
    raise exception 'NOT_DRAWING';
  end if;
  if (select count(label) from public.round_teams
      where round_id = p_round) <> 3 then
    raise exception 'DRAW_INCOMPLETE';
  end if;
  insert into public.sets (round_id, set_no, home_label, away_label)
    values (p_round, 1, 'A', 'B');
  update public.rounds set status = 'playing' where id = p_round;
end;
$$;

create function public.save_set_score(
  p_round uuid, p_set int, p_home int, p_away int,
  p_confirm_reset boolean default false
)
returns void language plpgsql security definer
set search_path = '' as $$
declare
  v_winner text;
  v_old_winner text;
begin
  perform public.assert_round_editor(p_round);
  perform 1 from public.rounds where id = p_round for update;

  if p_home is null or p_away is null
     or p_home < 0 or p_away < 0 or p_home = p_away then
    raise exception 'INVALID_SCORE';
  end if;

  update public.sets set home_score = p_home, away_score = p_away
    where round_id = p_round and set_no = p_set;
  if not found then
    raise exception 'SET_NOT_READY';
  end if;

  if p_set = 1 then
    v_winner := case when p_home > p_away then 'A' else 'B' end;
    select away_label into v_old_winner from public.sets
      where round_id = p_round and set_no = 2;

    if v_old_winner <> v_winner then
      if not p_confirm_reset and exists (
        select 1 from public.sets
        where round_id = p_round and set_no > 1
          and home_score is not null
      ) then
        raise exception 'WINNER_CHANGED';
      end if;
      delete from public.sets where round_id = p_round and set_no > 1;
    end if;

    insert into public.sets (round_id, set_no, home_label, away_label)
    values
      (p_round, 2, 'C', v_winner),
      (p_round, 3, 'C', case v_winner when 'A' then 'B' else 'A' end)
    on conflict do nothing;
  end if;

  update public.rounds set status = case
    when (select count(home_score) from public.sets
          where round_id = p_round) = 3 then 'done'
    else 'playing' end
  where id = p_round;
end;
$$;

revoke execute on all functions in schema public
  from public, anon, authenticated;
grant execute on function
  public.is_group_member(uuid),
  public.draw_card(uuid, int),
  public.confirm_draw(uuid),
  public.save_set_score(uuid, int, int, int, boolean)
to authenticated;
```

前端收到 `WINNER_CHANGED` 時跳出確認，使用者同意後帶 `p_confirm_reset = true` 重送。函式丟出錯誤時整筆交易會還原，所以原比分不變。

### 9.3 其餘 RPC

| 函式 | 做什麼 |
|---|---|
| `create_group(name, slug)` | 建立場，並把自己設為擁有者 |
| `add_editor(group, email)`、`remove_editor` | 管理副主揪，限擁有者。對方需先登入過 |
| `rename_group`、`reset_share_code(group)` | 限擁有者 |
| `create_game(group, date)` | 鎖定場後取下一個編號 |
| `start_first_round(game, slots)` | 建立當日球員、第一輪隊伍（直接帶 ABC）和第一局，活動改為 `active` |
| `save_round_draft(game, slots)` | 確認上一輪已完成，建立下一輪。重新分隊時覆蓋，已抽卡則拒絕 |
| `finish_game`、`reopen_game` | 鎖定或重新開啟活動 |
| `get_shared_game(code, no)` | 唯一開放給 `anon` 的函式，回傳唯讀資料，不含場設定和帳號 |

`slots` 是 18 筆 `{ slotNo, draftTeam, playerId | null, bindGroup | null }`。RPC 必須重新檢查：剛好 18 筆、每隊 6 人、球員屬於這個場、同一綁定組在同一隊。手動換人拆散綁定時，前端先移除該組綁定再送出。

每新增一個函式，都要明確撤銷預設執行權限，再授權給需要的角色。

## 10. 分隊演算法

### 10.1 介面

```ts
interface Slot {
  playerId: string | null;   // null = 補位
  gender: 'M' | 'F' | null;
  points: number;
  setsPlayed: number;
  bindGroup: number | null;
}

interface BalanceInput {
  slots: Slot[];             // 固定 18 筆
  history: string[][][];     // [輪][隊][playerId]，由舊到新
  completedSets: number;     // 全程出席者已打的局數
  weights: { lastRound: number; olderRound: number };
  tolerance: number;
}

type BalanceResult =
  | { ok: true; teams: Slot[][];
      femaleSpread: number; vacancySpread: number; pointSpread: number;
      repeatedPairs: number; genderLimitedByBinding: boolean;
      candidates: number; evaluated: number }
  | { ok: false; reason: 'BINDINGS_DO_NOT_FIT' };
```

### 10.2 計算用積分

- 一般球員：`points / setsPlayed × completedSets`。全程出席時就等於總積分。
- 補位和還沒出賽的人：使用已出賽球員的平均值。只供計算，畫面仍留空。

這能避免晚到的人因為 0 分被當成最弱的球員。

### 10.3 步驟

1. 把每個綁定組當成一個單位，其他人各自一個單位，由大到小排序。
2. 用回溯法把單位放進三隊，每隊上限 6。空的隊伍彼此等價，只試第一個，避免重複計算。
3. 每個完整組合依序比較：女生人數差距、補位差距、綜合分數。
4. `綜合分數 = 三隊積分最大差距 + 5 × 上一輪重複同隊對數 + 2 × 更早重複同隊對數`
5. 收集前兩項最佳、且綜合分數在最佳值 + `tolerance` 以內的組合，隨機選一組。
6. 「重新分隊」從同一批組合再選一組，並排除目前這組。

本輪綁定的人不計入重複同隊。沒有綁定時共有 2,858,856 種組合，全部放在 Web Worker 計算。重複同隊的分數已超過目前最佳值時，會提早放棄該組合。

### 10.4 必要測試

| 情境 | 預期 |
|---|---|
| 無綁定、18 個不同的人 | 走訪 2,858,856 種組合 |
| 第一輪後，三隊每人 50、43、47 分，無綁定 | 三隊都是 280 分，重複同隊 9 對 |
| 3 位女生 | 每隊 1 位 |
| 3 位女生，其中 2 位綁定 | 女生人數 2、1、0，並顯示原因 |
| 綁定 6 人 | 6 人自成一隊 |
| 綁定 4、4、4、3 人四組 | 回傳 `BINDINGS_DO_NOT_FIT` |
| 2 個補位 | 分在不同隊，計算時採平均分 |
| 晚到者 0 局 | 採平均分，不視為 0 分 |
| 相同輸入與固定亂數種子 | 結果相同 |

## 11. 錯誤與網路狀況

- 送出中鎖住按鈕，避免連點。
- 比分送出失敗時保留輸入內容，顯示「尚未儲存」和重試按鈕。
- 兩位主揪同時操作時，以資料庫狀態為準。被拒絕的一方重新載入目前步驟。
- 不做完整離線模式。沒有網路時可以看已載入的畫面，但抽籤和存檔需要連線。

## 12. 部署

1. 建立 Supabase 專案，套用 `supabase/migrations`，產生 TypeScript 型別。
2. 在 Google Cloud 建立 OAuth Client，callback 填 `https://<project-ref>.supabase.co/auth/v1/callback`。
3. Supabase Auth 開啟 Google，Site URL 填正式網址，Redirect URLs 加入正式網址和 `http://localhost:5173/**`。
4. Vercel 匯入 `volleyshuffle` repo，設定環境變數：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. 在 Vercel 加入子網域，依畫面指示到 DNS 設定 CNAME。
6. 加入 `vercel.json`，讓深層網址可以直接打開：

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

- `VITE_` 變數會公開在前端。Supabase 的 secret 或 service role key 絕不能放進去。
- Supabase 免費專案一週內活動太少可能被暫停。開打前一天先打開網站確認。

### 12.1 公開 repo 的注意事項

可以公開：

- `VITE_SUPABASE_URL` 和 publishable key。它們本來就會出現在瀏覽器，資料由 RLS 保護。
- migrations、RLS、RPC 原始碼。安全性不能依賴別人看不到規則。

不能提交：

- Supabase secret 或 service role key、資料庫密碼、access token
- Google OAuth client secret
- 真實球員姓名、分享碼、資料庫匯出檔，也包含測試資料和 README 截圖

上線前設定：

- [ ] 第一次 commit 前，`.gitignore` 加入 `.env`、`.env.*`，並保留 `!.env.example`
- [ ] 只提交 `.env.example`，內容用假值
- [ ] 開啟 GitHub secret scanning、push protection、Dependabot alerts
- [ ] GitHub、Supabase、Vercel、Google 帳號開啟兩步驟驗證
- [ ] GitHub Actions 的密鑰放在 repository secrets，不提供給 fork 的 PR
- [ ] commit email 改用 GitHub 的 noreply 地址
- [ ] 決定授權：願意讓別人使用就加 MIT LICENSE；不加則預設保留權利
- [ ] 限制每個帳號可建立的場數，避免免費額度被濫用

如果密鑰曾經提交，先到原服務撤銷並換新。只刪檔案沒有用，舊 commit 仍然看得到。

## 13. 實作階段

### 階段 1：核心邏輯

- [x] 建立專案、lint、Vitest、GitHub Actions
- [x] `matchups.ts`、`points.ts`
- [x] 分隊演算法與 Web Worker
- [ ] 在實際手機上量測分隊時間

**完成標準**：10.4 的測試全部通過，並在實際手機上量過分隊時間。

### 階段 2：資料庫與登入

- [ ] 資料表、view、RLS、RPC
- [ ] Google 登入、登入後返回原頁

**完成標準**：用兩個帳號測試，B 帳號無法讀寫 A 帳號的場；未登入者無法讀任何資料表。

### 階段 3：場與第一輪

- [ ] 我的場、建立場、常用球員
- [ ] 開活動、第一輪名單與隊伍

**完成標準**：能從上次名單替換球員，並用 17 人開始第一輪。

### 階段 4：對戰與比分

- [ ] 對戰表、自動帶入對手
- [ ] 更正比分與清空確認
- [ ] 即時排行

**完成標準**：完成一輪三局，積分與手算相同。

### 階段 5：下一輪分隊與抽籤

- [ ] 名單調整、綁定
- [ ] 分隊結果、重新分隊、手動換人
- [ ] 三張卡牌抽籤與確認

**完成標準**：抽一張後重新整理，結果仍在，且不能重抽。完成後可在現場試用。

### 階段 6：結算與分享

- [ ] 結束活動、總積分、歷史、複製文字
- [ ] 球員唯讀頁、副主揪

**完成標準**：Playwright 跑完三輪九局，總積分正確；重設分享碼後，舊連結失效。

### 階段 7：上線

- [ ] Vercel、子網域、正式環境 Google 登入
- [ ] 現場試用一次，依結果調整權重

## 14. 先不做

- 指定由誰補位，以及補位者的個人積分
- 一輪打到一半換人
- 18 人或三隊以外的賽制
- 跨活動的累積排行
- Supabase Realtime、PWA 完整離線模式
