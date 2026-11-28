-- Level 1000 for both tracks. No retroactive coins; preserve earned XP/REV.
-- Apply in one transaction. Historical XP remains; future XP requires a signed
-- game server. The browser-only result route must not mint rewardable XP.
create table public.level_reward_config (
 singleton boolean primary key default true check(singleton),
 activated_at timestamptz not null default clock_timestamp()
);
alter table public.level_reward_config enable row level security;
revoke all on public.level_reward_config from public,anon,authenticated;
insert into public.level_reward_config(singleton) values(true);
create table public.level_reward_cursor (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 xp_level integer not null default 1 check(xp_level between 1 and 1000),
 rev_level integer not null default 1 check(rev_level between 1 and 1000)
);
alter table public.level_reward_cursor enable row level security;
revoke all on public.level_reward_cursor from public,anon,authenticated;

-- The first ten REV thresholds and labels remain unchanged.
insert into public.rev_levels(level,required_total,label)
select l,8700+sum(2300+600*(l-10)::bigint+10*(l-10)::bigint*(l-10)) over(order by l),
 case when l=1000 then 'Ultime' when l>=500 then 'Éternel' when l>=100 then 'Légende suprême' when l>=50 then 'Mythique' else 'Prestige '||l::text end
from generate_series(11,1000) l
on conflict(level) do nothing;

create or replace function public.player_progress(p_user_id uuid)
returns table(xp bigint,level int,xp_into_level bigint,xp_for_level bigint,games_played bigint,wins bigint)
language sql stable security definer set search_path=public as $$
 with earned as (
   select coalesce(sum(case when p.outcome='win' then 25 when p.outcome='draw' then 15 else 10 end),0)::bigint xp
   from public.game_result_players p join public.game_results r on r.id=p.result_id
   cross join public.level_reward_config cfg
   where p.user_id=p_user_id and (p.created_at<cfg.activated_at or r.game_slug in ('la-meute','camouflip','dominorush','fortune-empire'))
 ), levelled as (
   select xp,least(1000,greatest(1,floor((1+sqrt(1+xp/12.5))/2)::int)) level from earned
 )
 select l.xp,l.level,case when l.level=1000 then 0::bigint else greatest(0,l.xp-50::bigint*l.level*(l.level-1)) end,
 case when l.level=1000 then 0::bigint else 100::bigint*l.level end,
 coalesce(t.games_played,0)::bigint,coalesce(t.wins,0)::bigint
 from levelled l left join public.game_stats_totals t on t.user_id=p_user_id;
$$;

-- Baseline uses extended REV ladder: no unexpected mass payment for old gifts.
insert into public.level_reward_cursor(user_id,xp_level,rev_level)
select p.id,pr.level,coalesce((select max(l.level) from public.rev_levels l where l.required_total<=coalesce(a.total_rev,0)),1)
from public.profiles p cross join lateral public.player_progress(p.id) pr
left join public.rev_accounts a on a.user_id=p.id;

create function public.level_reward_coins(p_level int)
returns int language sql immutable strict set search_path='' as $$
 select case when p_level between 2 and 1000 then least(1000,10+5*(p_level-2)) else 0 end
$$;
revoke all on function public.level_reward_coins(int) from public,anon,authenticated;

-- Only the authenticated application server can call this function. The API
-- derives the user id from auth.getUser(), never from request data.
create function public.claim_level_rewards(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_cursor public.level_reward_cursor;
 v_xp int; v_rev int; v_total_rev bigint; v_xp_coins bigint:=0; v_rev_coins bigint:=0; v_delta int; v_l int; v_inserted bigint;
begin
 if p_user_id is null or not exists(select 1 from public.profiles where id=p_user_id) then raise exception 'Profil introuvable' using errcode='22023'; end if;
 insert into public.level_reward_cursor(user_id) values(p_user_id) on conflict do nothing;
 select * into strict v_cursor from public.level_reward_cursor where user_id=p_user_id for update;
 select level into v_xp from public.player_progress(p_user_id);
 select coalesce((select total_rev from public.rev_accounts where user_id=p_user_id),0) into v_total_rev;
 select coalesce(max(level),1) into v_rev from public.rev_levels where required_total<=v_total_rev;
 if v_xp>v_cursor.xp_level or v_rev>v_cursor.rev_level then
  insert into public.wallet_accounts(user_id) values(p_user_id) on conflict do nothing;
  perform 1 from public.wallet_accounts where user_id=p_user_id for update;
  for v_l in (v_cursor.xp_level+1)..v_xp loop
   v_delta:=public.level_reward_coins(v_l);
   insert into public.wallet_ledger(user_id,delta_coins,reason,reference) values(p_user_id,v_delta,'reward','level:xp:'||p_user_id::text||':'||v_l::text) on conflict(reference) do nothing;
   get diagnostics v_inserted=row_count;v_xp_coins:=v_xp_coins+v_delta*v_inserted;
  end loop;
  for v_l in (v_cursor.rev_level+1)..v_rev loop
   v_delta:=public.level_reward_coins(v_l);
   insert into public.wallet_ledger(user_id,delta_coins,reason,reference) values(p_user_id,v_delta,'reward','level:rev:'||p_user_id::text||':'||v_l::text) on conflict(reference) do nothing;
   get diagnostics v_inserted=row_count;v_rev_coins:=v_rev_coins+v_delta*v_inserted;
  end loop;
  update public.level_reward_cursor set xp_level=greatest(xp_level,v_xp),rev_level=greatest(rev_level,v_rev) where user_id=p_user_id;
 end if;
 return jsonb_build_object('xpCoins',v_xp_coins,'revCoins',v_rev_coins,'xpLevel',v_xp,'revLevel',v_rev);
end;
$$;
revoke all on function public.claim_level_rewards(uuid) from public,anon,authenticated;
grant execute on function public.claim_level_rewards(uuid) to service_role;
