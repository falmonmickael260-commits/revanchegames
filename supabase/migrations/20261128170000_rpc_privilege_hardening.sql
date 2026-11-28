-- Restrict functions to the caller's existing RLS privileges when elevated access is unnecessary.
alter function public.game_popularity() security invoker;
alter function public.leaderboard(text,integer) security invoker;
alter function public.leaderboard_rank(uuid,text) security invoker;
alter function public.platform_stats() security invoker;
alter function public.player_progress(uuid) security invoker;
alter function public.recent_matches(uuid,integer) security invoker;
alter function public.unread_direct_message_counts() security invoker;
-- Private Kilomax commerce helpers must not be callable by the browser.
revoke execute on all functions in schema kilomax_commerce from public,anon,authenticated;
alter table kilomax_commerce.signing_key enable row level security;

CREATE OR REPLACE FUNCTION public.add_group_members(p_group_id uuid, p_member_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_role text;
  v_member uuid;
  v_added int := 0;
  v_size int;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;

  if cardinality(coalesce(p_member_ids,'{}'))>49 then raise exception 'Trop de membres' using errcode='22023'; end if;
  perform 1 from public.friend_groups where id=p_group_id for update;
  v_role := public.group_role(p_group_id, v_me);
  if v_role is null then
    raise exception 'tu n''es pas membre de ce groupe' using errcode = '42501';
  end if;
  if v_role not in ('owner', 'admin') then
    raise exception 'seul le créateur ou un administrateur peut ajouter des membres'
      using errcode = '42501';
  end if;

  select count(*) into v_size from public.friend_group_members where group_id = p_group_id;

  foreach v_member in array coalesce(p_member_ids, '{}')
  loop
    if v_size >= 50 then
      raise exception 'un groupe est limité à 50 membres' using errcode = '55000';
    end if;
    -- On n'ajoute que ses propres amis : être administrateur ne donne pas le
    -- droit d'enrôler des inconnus.
    if v_member <> v_me and public.are_friends(v_me, v_member) then
      insert into public.friend_group_members (group_id, user_id, role)
      values (p_group_id, v_member, 'member')
      on conflict do nothing;

      if found then
        v_added := v_added + 1;
        v_size := v_size + 1;
        insert into public.notifications (user_id, kind, actor_id, group_id)
        values (v_member, 'group_added', v_me, p_group_id);
      end if;
    end if;
  end loop;

  return v_added;
end;
$function$;

CREATE OR REPLACE FUNCTION public.block_player(p_other_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;
  if p_other_id is null or p_other_id = v_me then
    raise exception 'cible invalide' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(v_me,p_other_id)::text||':'||greatest(v_me,p_other_id)::text,1907));
  if exists(select 1 from public.friendships where least(requester_id,addressee_id)=least(v_me,p_other_id) and greatest(requester_id,addressee_id)=greatest(v_me,p_other_id) and status='blocked' and blocked_by is distinct from v_me) then
    raise exception 'Relation déjà bloquée par ce joueur' using errcode='42501';
  end if;
  delete from public.friendships
  where least(requester_id, addressee_id) = least(v_me, p_other_id)
    and greatest(requester_id, addressee_id) = greatest(v_me, p_other_id);

  insert into public.friendships (requester_id, addressee_id, status, blocked_by, responded_at)
  values (v_me, p_other_id, 'blocked', v_me, now());

  update public.game_invitations
  set status = 'cancelled', responded_at = now()
  where status = 'pending'
    and least(from_user_id, to_user_id) = least(v_me, p_other_id)
    and greatest(from_user_id, to_user_id) = greatest(v_me, p_other_id);

  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_friend_group(p_name text, p_member_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_group_id uuid;
  v_member uuid;
  v_count int;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'donne un nom à ton groupe' using errcode = '22023';
  end if;

  if cardinality(coalesce(p_member_ids,'{}'))>49 then raise exception 'Un groupe est limité à 50 membres' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_me::text,1908));
  select count(*) into v_count from public.friend_groups where owner_id = v_me;
  if v_count >= 30 then
    raise exception 'tu as atteint la limite de 30 groupes' using errcode = '55000';
  end if;

  insert into public.friend_groups (name, owner_id)
  values (trim(p_name), v_me)
  returning id into v_group_id;

  insert into public.friend_group_members (group_id, user_id, role)
  values (v_group_id, v_me, 'owner');

  foreach v_member in array coalesce(p_member_ids, '{}')
  loop
    if v_member <> v_me and public.are_friends(v_me, v_member) then
      -- `on conflict do nothing` : un même identifiant passé deux fois dans
      -- le tableau ne crée pas de doublon.
      insert into public.friend_group_members (group_id, user_id, role)
      values (v_group_id, v_member, 'member')
      on conflict do nothing;

      if found then insert into public.notifications (user_id, kind, actor_id, group_id)
      values (v_member, 'group_added', v_me, v_group_id); end if;
    end if;
  end loop;

  return v_group_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.kilomax_commit_state(p_code text, p_player_id text, p_secret uuid, p_expected_version integer, p_state jsonb, p_events jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room kilomax_online.rooms%rowtype;
  v_current text;
begin
  perform kilomax_online.assert_member(p_code, p_player_id, p_secret);
  select * into v_room from kilomax_online.rooms where code = p_code for update;
  if v_room.status <> 'playing' or v_room.version <> p_expected_version then
    return jsonb_build_object('ok', false, 'version', v_room.version);
  end if;

  v_current := v_room.state -> 'players' -> ((v_room.state ->> 'currentPlayerIndex')::int) ->> 'id';
  if p_player_id <> v_current and p_player_id <> v_room.host_id then
    -- someone else's turn: only allowed when both that driver and the host are gone
    if exists (
      select 1
        from kilomax_online.room_members as m
       where m.code = p_code
         and m.player_id in (v_current, v_room.host_id)
         and m.last_seen > now() - interval '60 seconds'
    ) then
      raise exception 'Ce n''est pas votre tour' using errcode = '42501';
    end if;
  end if;
  if kilomax_online.player_ids(p_state -> 'players') <> kilomax_online.player_ids(v_room.state -> 'players') then
    raise exception 'État invalide' using errcode = '22023';
  end if;
  if pg_column_size(p_state) > 262144 or pg_column_size(coalesce(p_events,'[]'::jsonb)) > 262144 or jsonb_array_length(coalesce(p_events, '[]'::jsonb)) > 30 then
    raise exception 'État trop volumineux' using errcode = '54000';
  end if;

  update kilomax_online.rooms
     set state = p_state,
         events = coalesce(p_events, '[]'::jsonb),
         last_actor = p_player_id,
         version = version + 1,
         status = case when p_state ->> 'phase' = 'gameover' then 'finished' else 'playing' end,
         updated_at = now()
   where code = p_code;
  return jsonb_build_object('ok', true, 'version', v_room.version + 1);
end;
$function$;

CREATE OR REPLACE FUNCTION public.send_direct_message(p_to_user_id uuid, p_body text)
 RETURNS direct_messages
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_row public.direct_messages;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;
  if public.player_restricted(v_me,true) then raise exception 'Messagerie suspendue' using errcode='42501'; end if;
  if p_to_user_id is null or p_to_user_id = v_me then
    raise exception 'destinataire invalide' using errcode = '22023';
  end if;
  if char_length(v_body) = 0 or char_length(v_body) > 1000 then
    raise exception 'message invalide' using errcode = '22023';
  end if;
  -- Réutilise les mêmes fonctions que `send_game_invitation` : une seule
  -- définition de « amis » et de « bloqué » pour toute la plateforme.
  if not public.are_friends(v_me, p_to_user_id) then
    raise exception 'vous ne pouvez écrire qu''à vos amis' using errcode = '42501';
  end if;
  if public.is_blocked_between(v_me, p_to_user_id) then
    raise exception 'relation bloquée' using errcode = '42501';
  end if;

  insert into public.direct_messages (from_user_id, to_user_id, body)
  values (v_me, p_to_user_id, v_body)
  returning * into v_row;

  return v_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.send_group_message(p_group_id uuid, p_body text)
 RETURNS friend_group_messages
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_row public.friend_group_messages;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;
  if public.player_restricted(v_me,true) then raise exception 'Messagerie suspendue' using errcode='42501'; end if;
  if char_length(v_body) = 0 or char_length(v_body) > 1000 then
    raise exception 'message invalide' using errcode = '22023';
  end if;
  if not public.is_group_member(p_group_id, v_me) then
    raise exception 'tu n''es pas membre de ce groupe' using errcode = '42501';
  end if;

  insert into public.friend_group_messages (group_id, user_id, body)
  values (p_group_id, v_me, v_body)
  returning * into v_row;

  -- Écrire vaut lecture : on ne compte pas ses propres messages comme non lus.
  update public.friend_group_members
  set last_read_at = v_row.created_at
  where group_id = p_group_id and user_id = v_me;

  return v_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.taboo_start_game(p_code text, p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.taboo_rooms%rowtype;
  v_uid uuid; v_a uuid; v_b uuid; v_card_id integer;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Session invalide.'; end if;
  select * into v_room from public.taboo_rooms where code=upper(trim(p_code)) for update;
  if v_room.id is null then raise exception 'Room introuvable.'; end if;
  select id into v_uid from public.taboo_players
    where room_id=v_room.id and token_hash=encode(sha256(decode(p_token,'hex')),'hex');
  if v_uid is null or v_uid is distinct from v_room.host_player_id then raise exception 'Seul le createur peut lancer la partie.'; end if;
  if v_room.status <> 'lobby' then raise exception 'Cette partie a deja commence.'; end if;
  select id into v_a from public.taboo_players where room_id=v_room.id and team='A' order by created_at limit 1;
  select id into v_b from public.taboo_players where room_id=v_room.id and team='B' order by created_at limit 1;
  if v_a is null or v_b is null then raise exception 'Une personne minimum par equipe.'; end if;
  select id into v_card_id from public.taboo_cards order by random() limit 1;
  if v_card_id is null then raise exception 'Aucune carte disponible.'; end if;
  update public.taboo_rooms set status='playing',current_team='A',
    current_card_id=v_card_id,used_card_ids=array[v_card_id],
    score_a=0,score_b=0,turn_ends_at=now()+interval '75 seconds',
    turn_number=1,guesser_id=v_a,referee_id=v_b
    where id=v_room.id returning * into v_room;
  update public.taboo_players set role=case
    when id=v_a then 'guesser' when id=v_b then 'referee' else 'player' end
    where room_id=v_room.id;
  return to_jsonb(v_room);
end $function$;
