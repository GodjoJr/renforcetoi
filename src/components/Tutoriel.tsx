"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Projecteur from "@/components/Projecteur";
import { useStore } from "@/lib/store";
import { AVATAR_TUTORIEL, getAvatar } from "@/lib/avatars";
import { useEtatSync } from "@/lib/sync";
import { getSupabaseClient } from "@/lib/supabase/client";

// Tutoriel de première connexion : 5 étapes courtes, une par onglet, avec
// navigation imposée. Terminer ou passer offre 100 XP et l'avatar 🦋.

// Chaque étape présente la page affichée puis montre, dans une bulle, l'onglet à
// toucher pour passer à la suivante : seul cet onglet reste cliquable.
const ETAPES: { page: string; titre: string; texte: string; bouton?: string; cible?: { href: string; nom: string; horsMenu?: boolean } }[] = [
  {
    page: "/",
    titre: "Bienvenue",
    texte: "Bienvenue sur RenforceToi ! Le renfo qui prépare tes courses : séances courtes, adaptées à ton objectif. Petit tour rapide en 6 étapes ?",
    bouton: "C'est parti",
  },
  { page: "/", titre: "Accueil", texte: "Ta séance du jour, ta semaine et ta progression.", cible: { href: "/planning", nom: "Planning" } },
  { page: "/planning", titre: "Planning", texte: "Toutes tes séances : liste, calendrier et historique.", cible: { href: "/statistiques", nom: "Stats" } },
  { page: "/statistiques", titre: "Stats", texte: "Ta régularité, tes records et ton volume d'entraînement.", cible: { href: "/club", nom: "Club" } },
  { page: "/club", titre: "Club", texte: "Ajoute tes proches avec leur code ami et encourage-les.", cible: { href: "/profil", nom: "Profil" } },
  {
    page: "/profil",
    titre: "Profil",
    texte: "Ton avatar, tes programmes (✏️ pour les régler), tes rappels et tes données.",
    cible: { href: "/programmes/nouveau", nom: "Nouveau", horsMenu: true },
  },
  { page: "/programmes/nouveau", titre: "Ton programme", texte: "Choisis ton objectif, ta date de course et tes jours disponibles : ton programme est prêt en un instant." },
];

export function recompenserTutoriel() {
  const { profile, updateProfile } = useStore.getState();
  if (profile.tutoFait) return;
  updateProfile({
    tutoFait: true,
    codesActives: [...(profile.codesActives ?? []), { code: "TUTORIEL", recompenses: ["xp:100", `avatar:${AVATAR_TUTORIEL}`], date: new Date().toISOString() }],
  });
}

/** Démarrage : automatique pour un nouveau compte (aucun programme), ou via « Revoir le tutoriel ». */
export default function Tutoriel() {
  const router = useRouter();
  const pathname = usePathname();
  const tutoFait = useStore((s) => s.profile.tutoFait);
  const sansProgramme = useStore((s) => s.programs.length === 0);
  // Prêt quand les données locales sont chargées et, si connecté, après la 1re synchro
  // (sinon un compte existant sur un nouvel appareil verrait le tutoriel).
  const [charge, setCharge] = useState(false);
  useEffect(() => {
    if (useStore.persist.hasHydrated()) setCharge(true);
    return useStore.persist.onFinishHydration(() => setCharge(true));
  }, []);
  const etatSync = useEtatSync((s) => s.etat);
  const synchroFaite = !getSupabaseClient() || (etatSync !== "inactif" && etatSync !== "en_cours");
  const hydrated = charge && synchroFaite;
  const [etape, setEtape] = useState<number | null>(null);
  const [fini, setFini] = useState(false);
  const [relance, setRelance] = useState(false);
  useEffect(() => {
    if (relance && pathname === "/") {
      setRelance(false);
      setEtape(0);
    }
  }, [relance, pathname]);

  useEffect(() => {
    if (!hydrated || pathname.startsWith("/login") || pathname.startsWith("/mentions-legales")) return;
    if (!tutoFait && sansProgramme && etape === null && pathname === "/") setEtape(0);
  }, [hydrated, tutoFait, sansProgramme, pathname, etape]);

  // L'utilisateur a touché l'onglet indiqué : étape suivante.
  useEffect(() => {
    if (etape === null || fini) return;
    // Seulement l'étape suivante (évite de sauter à la fin quand on relance depuis le Profil).
    const suivante = ETAPES[etape + 1];
    if (suivante && suivante.page === pathname && suivante.page !== ETAPES[etape].page) setEtape(etape + 1);
  }, [pathname, etape, fini]);

    // Relance manuelle depuis le Profil.
  useEffect(() => {
    const relancer = () => {
      setFini(false);
      setEtape(null);
      setRelance(true);
      router.push("/");
    };
    window.addEventListener("renforcetoi:tutoriel", relancer);
    return () => window.removeEventListener("renforcetoi:tutoriel", relancer);
  }, [router]);

  if (etape === null) return null;

  const terminer = () => {
    const premiere = !useStore.getState().profile.tutoFait;
    recompenserTutoriel();
    if (premiere) setFini(true);
    else setEtape(null);
  };

  if (fini)
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-6" role="dialog" aria-label="Tutoriel terminé">
        <div className="pop w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
          <p className="text-5xl">{getAvatar(AVATAR_TUTORIEL).emoji}</p>
          <p className="mt-3 text-lg font-bold">Bienvenue dans RenforceToi !</p>
          <p className="mt-1 text-sm text-neutral-600">Cadeau de bienvenue : +100 XP et l&apos;avatar {getAvatar(AVATAR_TUTORIEL).emoji}, à choisir dans ton Profil.</p>
          <button
            onClick={() => {
              setFini(false);
              setEtape(null);
              if (pathname !== "/programmes/nouveau") router.push("/");
            }}
            className="mt-5 w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white"
          >
            C&apos;est parti !
          </button>
        </div>
      </div>
    );

  const e = ETAPES[etape];
  const c = e.cible;
  return (
    <Projecteur
      selecteur={c && (c.horsMenu ? `main a[href="${c.href}"]` : `nav a[href="${c.href}"]`)}
      defiler={c?.horsMenu}
      label={`Tutoriel : ${e.titre}`}
      entete={`${etape + 1} / ${ETAPES.length} · ${e.titre}`}
      texte={e.texte}
      indication={(enHaut) =>
        c && (
          <p className="mt-2 text-sm font-semibold text-neutral-900">
            {enHaut ? "👆" : "👇"} Touche « {c.nom} » pour continuer
          </p>
        )
      }
      pied={
        <>
          <button onClick={terminer} className="text-xs text-neutral-400 underline">
            Passer le tutoriel
          </button>
          {!c && (
            <button
              onClick={e.bouton ? () => setEtape(etape + 1) : terminer}
              className="ml-auto rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white"
            >
              {e.bouton ?? "Terminer"}
            </button>
          )}
        </>
      }
    />
  );
}
