-- Restore photo/banner uploads through the existing authenticated server endpoints only.
-- Preserve ordinary emoji avatars, existing RLS and storage policies.
drop trigger if exists pause_profile_media on public.profiles;
drop function if exists public.pause_profile_media();
create or replace function public.guard_profile_media_writes()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  if current_user in ('service_role','postgres','supabase_admin') then return new; end if;
  if tg_op = 'INSERT' then
    if new.avatar_url ~* '^https?://' or new.banner_url is not null then
      raise exception 'Les images doivent être envoyées par le serveur.' using errcode='42501';
    end if;
  else
    if (new.avatar_url is distinct from old.avatar_url and new.avatar_url ~* '^https?://')
       or (new.banner_url is distinct from old.banner_url and new.banner_url is not null) then
      raise exception 'Les images doivent être envoyées par le serveur.' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_profile_media_writes on public.profiles;
create trigger guard_profile_media_writes before insert or update of avatar_url,banner_url on public.profiles
for each row execute function public.guard_profile_media_writes();
