-- Restrict table privileges independently of RLS; TRUNCATE bypasses RLS.
-- No data is deleted. Keep established read policies and legitimate RPCs.
revoke truncate, references, trigger on all tables in schema public from public, anon, authenticated;
revoke insert, update, delete on public.cancelled_role_requests, public.direct_messages, public.friend_group_members, public.friend_group_messages, public.friend_groups, public.friendships, public.game_catalog, public.game_invitations, public.notifications, public.reports, public.role_reservations, public.room_registry from public, anon, authenticated;
revoke update, delete on public.chat_messages from public, anon, authenticated;
revoke insert on public.chat_messages from public, anon;
revoke update on public.matchmaking_queue from public, anon, authenticated;
revoke insert, delete on public.matchmaking_queue from public, anon;
revoke insert, update, delete on public.push_subscriptions from public, anon;
-- Only editable profile fields may be written by clients. Fixed identifiers,
-- moderation state, banner uploads and account timestamps remain server-owned.
revoke insert, update, delete on public.profiles from public, anon, authenticated;
grant update(username, avatar_url, share_activity, allow_friend_requests, ghost_mode, profile_visible, signature) on public.profiles to authenticated;
alter policy profiles_update_own on public.profiles to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
-- Explicit deny by privilege in addition to the existing owner-read RLS.
revoke insert, update, delete on public.wallet_accounts,public.wallet_ledger,public.rev_accounts,public.rev_ledger,public.rev_levels,public.game_results,public.game_result_players,public.admin_members,public.gift_send_batches,public.gift_received_events,public.gift_reward_rolls,public.gift_collection,public.promo_codes,public.promo_redemptions,public.stripe_purchases,public.stripe_events from public,anon,authenticated;
-- The browser must never call privileged settlement/recording functions.
revoke execute on function public.record_game_result(text,text,text,jsonb,jsonb),public.record_la_meute_result(text,text,jsonb,jsonb),public.apply_wallet_ledger(),public.send_virtual_gift(uuid,uuid,text,integer,text,text,text,uuid),public.send_self_gift(uuid,text,integer,uuid),public.set_avatar_status(uuid,text) from public,anon,authenticated;
