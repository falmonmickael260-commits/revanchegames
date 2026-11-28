"use client";

import { VoiceDock } from "@/components/voice/VoiceDock";

import { Suspense, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { BottomNav } from "./BottomNav";
import { Header } from "./Header";
import { AuthHashErrorRedirect } from "@/components/auth/AuthHashErrorRedirect";
import { GameViewport } from "@/components/game/GameViewport";
import { ResumeGamePill } from "@/components/game/ResumeGamePill";
import { useGameSession } from "@/components/game/GameSessionProvider";
import { ChatDock } from "@/components/chat/ChatDock";
import { InvitationToast } from "@/components/social/InvitationToast";
import { PushInstallPrompt } from "@/components/social/PushInstallPrompt";
import { InGameInviteDock } from "@/components/social/InGameInviteDock";
import { GAMES } from "@/data/games";

/**
 * La coquille de la plateforme, et l'arbitre de ce qui s'affiche autour du
 * contenu.
 *
 * Deux modes :
 *
 *  • Mode plateforme — en-tête, navigation latérale sur ordinateur et barre
 *    d'app fixe sur mobile. Le contenu mobile défile dans sa propre surface.
 *  • Mode immersif, sur /play/<slug> — toute cette chrome est masquée au
 *    profit de la seule barre de jeu de <GameViewport />. Sur mobile, cela
 *    rend au jeu la hauteur de l'en-tête et celle de la barre d'onglets
 *    (~120 px) ; sur ordinateur, les 240 px de la barre latérale.
 *
 * <GameViewport />, <ResumeGamePill /> et <ChatDock /> sont montés ici, hors
 * de l'arbre des routes, donc jamais démontés quand le joueur change de
 * section : c'est ce qui permet à une partie et à un chat de survivre à la
 * navigation.
 */
export function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { active } = useGameSession();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!pathname.startsWith("/play/")) mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  // Brief compositor-only reveal; do not remount pages, game frames or voice/chat providers.
  const previousPath=useRef(pathname);
  useEffect(()=>{
    const previous=previousPath.current;previousPath.current=pathname;
    if(previous===pathname||pathname.startsWith("/play/")||pathname.startsWith("/voice")||pathname.startsWith("/chat")||pathname.startsWith("/messages")||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const animation=mainRef.current?.animate([{opacity:0.72},{opacity:1}],{duration:160,easing:"ease-out"});
    return()=>animation?.cancel();
  },[pathname]);
  const immersive = pathname.startsWith("/play/");
  // La page /chat tient son propre abonnement sur le même salon : le chat
  // flottant s'y met en retrait pour ne pas doubler messages et connexion.
  const onChatPage = pathname === "/chat";

  return (
    <div className={`rg-shell-root flex min-h-dvh bg-void ${immersive ? "" : "rg-club-shell rg-party-shell rg-premium-shell"}`}>
      <div className="rg-grain" />
      <AuthHashErrorRedirect />

      {!immersive && <Sidebar />}

      <div className="rg-shell-content flex min-h-dvh min-w-0 flex-1 flex-col">
        {!immersive && (
          <Suspense
            fallback={
              <div
                className="shrink-0 border-b border-border-soft bg-void/80"
                style={{ height: "var(--rg-header-h)" }}
              />
            }
          >
            <Header />
          </Suspense>
        )}

        <main
          ref={mainRef}
          className={`rg-app-main min-w-0 flex-1 ${pathname === "/" ? "rg-club-hall-main" : ""}`}
          // Place réservée à la barre d'app mobile et à la zone de sécurité.
          // La navigation fixe fait 76 px (safe area comprise) et tombe à 0
          // sur ordinateur où la navigation latérale prend le relais.
          style={immersive ? undefined : { paddingBottom: "var(--rg-bottom-nav-h)" }}
        >
          {process.env.NEXT_PUBLIC_RG_VISUAL_PREVIEW === "1" && <div className="rg-preview-notice" role="note">APERÇU V15 · EXPÉRIENCE MOBILE · Comptes, parties et transactions réels désactivés</div>}
          {children}
        </main>
      </div>

      {!immersive && <BottomNav />}

      {/* Le jeu en cours : visible sur sa route, maintenu en vie ailleurs. */}
      <GameViewport />
      <VoiceDock />

      {/* Retour à la partie — seulement quand on l'a quittée des yeux. */}
      {active && !immersive && <ResumeGamePill />}

      {/* Chat accessible pendant toute la partie, y compris en naviguant. */}
      {active && <ChatDock suspended={onChatPage} onGameScreen={immersive} />}

      {/* Inviter un ami sans quitter l'écran de jeu — seulement là, pour ne
          pas dupliquer le sélecteur de jeu de <InviteFriendDialog /> (ouvert
          depuis /friends), où le jeu reste à choisir. */}
      {active && immersive && (active.slug === "bombshift" || GAMES.find(game => game.id === active.slug)?.supportsRooms !== false) && (active.slug === "bombshift" || GAMES.find(game => game.id === active.slug)?.supportsPlatformInvites !== false) && <InGameInviteDock gameSlug={active.slug} roomCode={active.roomCode} />}

      {/* Invitation reçue : par-dessus tout, y compris l'écran de jeu, où
          l'en-tête et sa cloche sont masqués. Une invitation est périssable. */}
      <Suspense fallback={null}><InvitationToast /></Suspense>

      {/* Proposition d'activer les notifications — seulement hors partie, pour
          ne jamais concurrencer l'écran de jeu ou son chat flottant. */}
      {!immersive && <PushInstallPrompt />}
    </div>
  );
}
