"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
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
  return (
    <Projecteur
      etape={e}
      numero={etape}
      total={ETAPES.length}
      onPasser={terminer}
      onTerminer={e.bouton ? () => setEtape(etape + 1) : terminer}
    />
  );
}

/** Voile gris percé autour de l'élément à toucher, et bulle blanche qui le désigne. */
function Projecteur({
  etape,
  numero,
  total,
  onPasser,
  onTerminer,
}: {
  etape: (typeof ETAPES)[number];
  numero: number;
  total: number;
  onPasser: () => void;
  onTerminer: () => void;
}) {
  const [cadre, setCadre] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!etape.cible) return setCadre(null);
    const mesurer = () => {
      const el = document.querySelector(etape.cible!.horsMenu ? `main a[href="${etape.cible!.href}"]` : `nav a[href="${etape.cible!.href}"]`);
      setCadre(el ? el.getBoundingClientRect() : null);
    };
    if (etape.cible.horsMenu) document.querySelector(`main a[href="${etape.cible.href}"]`)?.scrollIntoView({ block: "center" });
    mesurer();
    const t = setInterval(mesurer, 400); // suit les changements de mise en page (clavier, rotation)
    window.addEventListener("resize", mesurer);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", mesurer);
    };
  }, [etape]);

  const m = 6; // marge autour de la zone éclairée
  const trou = cadre && { x: cadre.left - m, y: cadre.top - m, l: cadre.width + 2 * m, h: cadre.height + 2 * m };
  const voile = "pointer-events-auto fixed bg-black/55";
  const enHaut = !!trou && trou.y + trou.h / 2 < window.innerHeight / 2;

  return (
    <div role="dialog" aria-label={`Tutoriel : ${etape.titre}`} className="pointer-events-none fixed inset-0 z-[70]">
      {/* Voile en 4 morceaux autour du trou : tout est bloqué sauf l'élément éclairé. */}
      {trou ? (
        <>
          <div className={clsx(voile, "inset-x-0 top-0 z-[70]")} style={{ height: trou.y }} />
          <div className={clsx(voile, "inset-x-0 bottom-0 z-[70]")} style={{ top: trou.y + trou.h }} />
          <div className={clsx(voile, "left-0 z-[70]")} style={{ top: trou.y, height: trou.h, width: trou.x }} />
          <div className={clsx(voile, "right-0 z-[70]")} style={{ top: trou.y, height: trou.h, left: trou.x + trou.l }} />
          <div className="pointer-events-none fixed z-[70] rounded-2xl ring-4 ring-white" style={{ left: trou.x, top: trou.y, width: trou.l, height: trou.h }} />
        </>
      ) : (
        <div className={clsx(voile, "inset-0 z-[70]")} />
      )}

      <div
        className="pop pointer-events-auto fixed inset-x-4 z-[71] mx-auto max-w-sm"
        style={
          trou
            ? enHaut
              ? { top: trou.y + trou.h + 16 }
              : { bottom: window.innerHeight - trou.y + 16 }
            : { bottom: "calc(6rem + env(safe-area-inset-bottom))" }
        }
      >
        <div className="relative rounded-2xl bg-white p-4 shadow-xl">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-600">
            {numero + 1} / {total} · {etape.titre}
          </p>
          <p className="mt-1 text-sm text-neutral-800">{etape.texte}</p>
          {etape.cible && (
            <p className="mt-2 text-sm font-semibold text-neutral-900">
              {enHaut ? "👆" : "👇"} Touche « {etape.cible.nom} » pour continuer
            </p>
          )}
          <div className="mt-3 flex items-center gap-2">
            <button onClick={onPasser} className="text-xs text-neutral-400 underline">
              Passer le tutoriel
            </button>
            {!etape.cible && (
              <button onClick={onTerminer} className="ml-auto rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white">
                {etape.bouton ?? "Terminer"}
              </button>
            )}
          </div>
          {trou && (
            <span
              className={clsx("absolute h-4 w-4 -translate-x-1/2 rotate-45 bg-white", enHaut ? "-top-2" : "-bottom-2")}
              style={{ left: Math.min(Math.max(trou.x + trou.l / 2 - 16, 24), window.innerWidth - 56) }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
