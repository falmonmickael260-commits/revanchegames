-- Persistent creation quota: deleting a group does not reset the hourly limit.
create table public.friend_group_creation_log (
 id bigint generated always as identity primary key,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp()
);
create index friend_group_creation_log_user_time on public.friend_group_creation_log(user_id,created_at desc);
alter table public.friend_group_creation_log enable row level security;
revoke all on public.friend_group_creation_log from public,anon,authenticated;
-- Enforce capacity at the storage boundary too, including trusted writes.
create function public.enforce_friend_group_capacity()
returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and new.group_id=old.group_id then return new; end if;
 perform 1 from public.friend_groups where id=new.group_id for update;
 if not found then raise exception 'Groupe introuvable' using errcode='23503'; end if;
 if exists(select 1 from public.friend_group_members where group_id=new.group_id and user_id=new.user_id) then return new; end if;
 if (select count(*) from public.friend_group_members where group_id=new.group_id)>=50 then
   raise exception 'Un groupe est limité à 50 membres' using errcode='55000';
 end if;
 return new;
end $$;
revoke execute on function public.enforce_friend_group_capacity() from public,anon,authenticated;
create trigger enforce_friend_group_capacity before insert or update of group_id,user_id on public.friend_group_members for each row execute function public.enforce_friend_group_capacity();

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
  if public.player_restricted(v_me,false) then raise exception 'Compte suspendu' using errcode='42501'; end if;
  if (select count(*) from public.friend_group_creation_log where user_id=v_me and created_at>clock_timestamp()-interval '1 hour')>=5 then
    raise exception 'Limite de 5 créations de groupe par heure' using errcode='55000';
  end if;
  delete from public.friend_group_creation_log where user_id=v_me and created_at<clock_timestamp()-interval '24 hours';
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

  insert into public.friend_group_creation_log(user_id) values(v_me);
  return v_group_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.remove_friend(p_other_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_deleted int;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;

  if p_other_id is null or p_other_id=v_me then raise exception 'Cible invalide' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(v_me,p_other_id)::text||':'||greatest(v_me,p_other_id)::text,1907));
  delete from public.friendships
  where least(requester_id, addressee_id) = least(v_me, p_other_id)
    and greatest(requester_id, addressee_id) = greatest(v_me, p_other_id)
    -- On ne lève pas un blocage par mégarde : cela passe par unblock_player.
    and status <> 'blocked';

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$function$;

CREATE OR REPLACE FUNCTION public.remove_group_member(p_group_id uuid, p_user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_role text;
  v_target_role text;
  v_heir uuid;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;

  perform 1 from public.friend_groups where id=p_group_id for update;
  v_role := public.group_role(p_group_id, v_me);
  if v_role is null then
    raise exception 'tu n''es pas membre de ce groupe' using errcode = '42501';
  end if;

  v_target_role := public.group_role(p_group_id, p_user_id);
  if v_target_role is null then
    raise exception 'cette personne n''est pas membre du groupe' using errcode = 'P0002';
  end if;

  if p_user_id <> v_me then
    if v_role not in ('owner', 'admin') then
      raise exception 'seul le créateur ou un administrateur peut retirer un membre'
        using errcode = '42501';
    end if;
    -- Un administrateur ne peut pas évincer le propriétaire.
    if v_target_role = 'owner' then
      raise exception 'le créateur du groupe ne peut pas être retiré' using errcode = '42501';
    end if;
    -- Ni un autre administrateur : seul le propriétaire arbitre entre pairs.
    if v_target_role = 'admin' and v_role <> 'owner' then
      raise exception 'seul le créateur peut retirer un administrateur' using errcode = '42501';
    end if;
  end if;

  delete from public.friend_group_members
  where group_id = p_group_id and user_id = p_user_id;

  if p_user_id <> v_me then
    insert into public.notifications (user_id, kind, actor_id, group_id)
    values (p_user_id, 'group_removed', v_me, p_group_id);
  end if;

  if v_target_role = 'owner' then
    select user_id into v_heir
    from public.friend_group_members
    where group_id = p_group_id
    order by (role = 'admin') desc, joined_at
    limit 1;

    if v_heir is null then
      delete from public.friend_groups where id = p_group_id;
      return 'deleted';
    end if;

    update public.friend_group_members
    set role = 'owner'
    where group_id = p_group_id and user_id = v_heir;

    update public.friend_groups set owner_id = v_heir where id = p_group_id;
    return 'transferred';
  end if;

  return 'removed';
end;
$function$;

CREATE OR REPLACE FUNCTION public.send_friend_request(p_target_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_id uuid;
  v_existing public.friendships;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;
  if p_target_id is null or p_target_id = v_me then
    raise exception 'destinataire invalide' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_target_id) then
    raise exception 'joueur introuvable' using errcode = 'P0002';
  end if;
  if not (select allow_friend_requests from public.profiles where id = p_target_id) then
    raise exception 'ce joueur n''accepte pas les demandes d''ami' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(v_me,p_target_id)::text||':'||greatest(v_me,p_target_id)::text,1907));
  select * into v_existing
  from public.friendships
  where least(requester_id, addressee_id) = least(v_me, p_target_id)
    and greatest(requester_id, addressee_id) = greatest(v_me, p_target_id);

  if v_existing.id is not null then
    if v_existing.status = 'blocked' then
      raise exception 'relation bloquée' using errcode = '42501';
    end if;
    -- Déjà amis, ou demande déjà en attente dans un sens ou l'autre :
    -- on renvoie la relation existante au lieu d'en créer une seconde.
    return v_existing.id;
  end if;

  insert into public.friendships (requester_id, addressee_id, status)
  values (v_me, p_target_id, 'pending')
  returning id into v_id;

  insert into public.notifications (user_id, kind, actor_id)
  values (p_target_id, 'friend_request', v_me);

  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.unblock_player(p_other_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_deleted int;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;

  if p_other_id is null or p_other_id=v_me then raise exception 'Cible invalide' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(v_me,p_other_id)::text||':'||greatest(v_me,p_other_id)::text,1907));
  delete from public.friendships
  where status = 'blocked'
    and blocked_by = v_me
    and least(requester_id, addressee_id) = least(v_me, p_other_id)
    and greatest(requester_id, addressee_id) = greatest(v_me, p_other_id);

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$function$;

CREATE OR REPLACE FUNCTION public.update_friend_group(p_group_id uuid, p_name text DEFAULT NULL::text, p_promote_user_id uuid DEFAULT NULL::uuid, p_promote_role text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me uuid := auth.uid();
  v_role text;
begin
  if v_me is null then
    raise exception 'authentification requise' using errcode = '42501';
  end if;

  perform 1 from public.friend_groups where id=p_group_id for update;
  v_role := public.group_role(p_group_id, v_me);
  if v_role is null or v_role not in ('owner', 'admin') then
    raise exception 'droits insuffisants' using errcode = '42501';
  end if;

  if p_name is not null then
    if char_length(trim(p_name)) = 0 then
      raise exception 'le nom ne peut pas être vide' using errcode = '22023';
    end if;
    update public.friend_groups set name = trim(p_name) where id = p_group_id;
  end if;

  if p_promote_user_id is not null then
    -- Distribuer des rôles est une prérogative du propriétaire seul.
    if v_role is distinct from 'owner' then
      raise exception 'seul le créateur peut changer les rôles' using errcode = '42501';
    end if;
    if p_promote_role is null or p_promote_role not in ('admin', 'member') then
      raise exception 'rôle invalide' using errcode = '22023';
    end if;
    if p_promote_user_id = v_me then
      raise exception 'le créateur garde son rôle' using errcode = '22023';
    end if;

    update public.friend_group_members
    set role = p_promote_role
    where group_id = p_group_id and user_id = p_promote_user_id;
  end if;

  return true;
end;
$function$;
