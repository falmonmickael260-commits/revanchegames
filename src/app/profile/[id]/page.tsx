import { PROFILE_MEDIA_ENABLED } from "@/lib/profile-media";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, Gamepad2, Lock, Trophy, Target, Users, Gift, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { PlayerTabs } from "@/components/profile/PlayerTabs";
import { GAMES } from "@/data/games";
import { GameArt } from "@/components/library/GameArt";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/library/EmptyState";
import { createClient } from "@/lib/supabase/server";
import { toFriendProfile, type FriendProfileRow } from "@/lib/social/friend-profile";
import { ReportPlayerButton } from "@/components/social/ReportPlayerButton";
import { LevelBadge } from "@/components/stats/LevelBadge";
import { RevProgress, type RevProgressRow } from "@/components/gifts/RevProgress";
import { GiftWall } from "@/components/gifts/GiftWall";

// `id` est un identifiant de compte quelconque, impossible à énumérer à
// l'avance via `generateStaticParams` (contrairement à /play/<slug>, dont la
// liste de jeux est connue) : la coquille lit `usePathname()` pour savoir si
// elle est en mode immersif, ce qui bloquerait sinon le rendu statique de
// cette route précise. Documenté dans migrating-to-cache-components.md.
export const instant = false;

export default async function FriendProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <FriendProfileContent paramsPromise={params} />
    </Suspense>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader eyebrow="Communauté" title="Profil" />
      <div className="h-24 animate-pulse rounded-2xl border border-border-soft bg-surface" />
    </div>
  );
}

async function FriendProfileContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  // Le jeton de session vient des cookies, connus seulement à la requête —
  // voir docs/PLATFORM.md / Next.js 16 Cache Components.
  await connection();
  const { id } = await paramsPromise;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return (
      <Shell>
        <EmptyState
          icon={Users}
          title="Connecte-toi pour voir ce profil"
          message="Les profils des amis ne sont visibles qu'entre comptes Revanche Games."
        />
      </Shell>
    );
  }

  if (auth.user.id === id) {
    return (
      <Shell>
        <EmptyState
          icon={Users}
          title="C'est ton propre profil"
          message="Retrouve tes statistiques et tes réglages sur ta page de profil."
          action={
            <Link
              href="/profile"
              className="rounded-lg bg-gradient-to-r from-cyan to-violet px-4 py-2 font-display text-sm font-semibold text-void"
            >
              Aller à mon profil
            </Link>
          }
        />
      </Shell>
    );
  }

  const { data: catalog } = await supabase
    .from("game_catalog")
    .select("slug, display_name, sort_order")
    .order("sort_order");

  const { data: rows, error } = await supabase.rpc("get_friend_profile", { p_user_id: id });

  if (error || !rows?.[0]) {
    return (
      <Shell>
        <EmptyState
          icon={Lock}
          title="Profil inaccessible"
          message={
            error?.message.includes("amis")
              ? "Ce profil n'est visible qu'entre amis — vous ne vous êtes pas encore ajoutés."
              : (error?.message ?? "Profil introuvable.")
          }
          action={
            <Link
              href="/friends"
              className="rounded-lg border border-border-soft px-4 py-2 font-display text-sm font-semibold text-text-dim"
            >
              Retour à mes amis
            </Link>
          }
        />
      </Shell>
    );
  }

  const profile = toFriendProfile(rows[0] as FriendProfileRow);
  const { data: bannerUrl } = await supabase.rpc("get_friend_banner", { p_user_id: id });
  const { data: revRows } = await supabase.rpc("get_rev_progress", { p_user_id: id });
  const memberSince = new Date(profile.memberSince).toLocaleDateString("fr-FR", {
    year: "numeric",
    month: "long",
  });
  const perGameBySlug = new Map((profile.perGame ?? []).map((g) => [g.gameSlug, g]));

  return (
    <Shell>
      <div className="rg-profile-identity rg-public-profile-identity rg-player-public-card">
        <div className="rg-profile-banner rg-profile-banner-public" style={PROFILE_MEDIA_ENABLED && typeof bannerUrl === "string" && bannerUrl ? { backgroundImage: `linear-gradient(0deg,#0d1420aa,transparent 72%),url(${JSON.stringify(bannerUrl)})` } : undefined} />
        <div className="rg-player-public-main"><span className="rg-player-public-avatar"><Avatar username={profile.username} avatarUrl={profile.avatarUrl} /></span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-display text-lg font-semibold text-text">
            {profile.username}
            {profile.level !== null && (
              <LevelBadge
                compact
                progress={{ level: profile.level, xp: 0, xpIntoLevel: 0, xpForLevel: 0 }}
              />
            )}
          </p>
          {profile.playerTag && (
            <p className="font-body text-xs tracking-wide text-text-faint">RG-{profile.playerTag}</p>
          )}
          {/* La signature reste affichée même si le profil est masqué : c'est
              une présentation écrite pour être lue, pas une statistique. */}
          {profile.signature && (
            <p
              className="mt-1.5 font-body text-sm italic text-text-dim"
              style={{ overflowWrap: "anywhere" }}
            >
              « {profile.signature} »
            </p>
          )}
          <p className="mt-1 font-body text-sm text-text-faint">Membre depuis {memberSince}</p>
        </div>

        <ReportPlayerButton targetId={id} username={profile.username} /></div><div className="rg-player-public-actions"><Link href={`/messages?with=${id}`}><MessageCircle/> Message</Link><Link href={`/messages?with=${id}&gift=1`} className="rg-player-gift-action"><Gift/> Offrir un cadeau</Link></div>
      </div>

      {!profile.profileVisible ? (
        <EmptyState
          icon={Lock}
          title="Profil privé"
          message={`${profile.username} n'a pas rendu ses statistiques et sa liste d'amis visibles.`}
        />
      ) : (
        <>
          <RevProgress userId={id} initial={(revRows?.[0] ?? null) as RevProgressRow | null} />
          <div className="rg-profile-record"><div><Gamepad2/><strong>{profile.gamesPlayed??0}</strong><span>Parties</span></div><div><Trophy/><strong>{profile.wins??0}</strong><span>Victoires</span></div><div><Target/><strong>{profile.winRate!=null?`${profile.winRate}%`:"—"}</strong><span>Réussite</span></div></div>
          <PlayerTabs initial="gifts" tabs={[{id:"gifts",label:"Cadeaux",content:<GiftWall userId={id}/>},{id:"games",label:"Stats",content:<section className="rg-profile-games-section"><h2 className="rg-player-subtitle">Statistiques par jeu</h2><div className="rg-profile-game-stats">{(catalog??[]).map(game=>{const row=perGameBySlug.get(game.slug);const art=GAMES.find(g=>g.id===game.slug);return <article key={game.slug} className="rg-profile-game-row"><div className="rg-profile-game-thumb">{art?<GameArt game={art} className="h-full w-full"/>:<Gamepad2/>}</div><div className="rg-profile-game-detail"><h3>{game.display_name}</h3><p>{row?.gamesPlayed??0} parties · {row?.wins??0} victoires</p></div><strong>{row?.winRate!=null?`${row.winRate}%`:"—"}</strong></article>})}</div></section>},{id:"friends",label:"Amis",content:<div>
            <p className="mb-3 font-display text-xs font-semibold uppercase tracking-[0.3em] text-violet">
              Amis ({profile.friends?.length ?? 0})
            </p>
            {!profile.friends || profile.friends.length === 0 ? (
              <p className="font-body text-sm text-text-faint">Pas encore d&apos;amis sur la plateforme.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {profile.friends.map((friend) => (
                  <li
                    key={friend.id}
                    className="flex items-center gap-3 rounded-xl border border-border-soft bg-surface px-3 py-2.5"
                  >
                    <Avatar username={friend.username} avatarUrl={friend.avatarUrl} size="sm" />
                    <span className="min-w-0 flex-1 truncate font-display text-sm font-semibold text-text">
                      {friend.username}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>}]}/>
        </>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="rg-player-page rg-player-public mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex items-center gap-3">
        <Link
          href="/friends"
          aria-label="Retour à mes amis"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-soft text-text-dim transition-colors hover:border-border hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="rg-player-subtitle">Profil joueur</h1>
      </div>
      {children}
    </div>
  );
}
