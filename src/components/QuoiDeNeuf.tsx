"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import Projecteur from "@/components/Projecteur";
import { useStore } from "@/lib/store";
import { useEtatSync } from "@/lib/sync";
import { getSupabaseClient } from "@/lib/supabase/client";
import { CLE_VERSION_VUE, ETAPES_VISITE, nouveautesDepuis, TOUJOURS_AFFICHER, useVisiteNouveautes, versionCourante, type Nouveaute } from "@/lib/nouveautes";

/**
 * Après une mise à jour, sur l'Accueil : fenêtre des nouvelles fonctionnalités.
 * La croix la ferme pour de bon ; « Voir les changements » lance une visite
 * guidée (voile gris + bulle) avec des exemples simulés dans le Club.
 */
export default function QuoiDeNeuf() {
  const pathname = usePathname();
  const router = useRouter();
  const tutoFait = useStore((s) => s.profile.tutoFait);
  const [charge, setCharge] = useState(false);
  const [liste, setListe] = useState<Nouveaute[]>([]);
  const etape = useVisiteNouveautes((s) => s.etape);
  const setEtape = useVisiteNouveautes((s) => s.set);
  const dejaMontree = useRef(false); // une fois par chargement de l'app

  useEffect(() => {
    if (useStore.persist.hasHydrated()) setCharge(true);
    return useStore.persist.onFinishHydration(() => setCharge(true));
  }, []);
  // Comme le tutoriel : on attend la 1re synchro, sinon un compte existant sur un
  // nouvel appareil serait pris pour un nouveau compte (tutoFait pas encore reçu).
  const etatSync = useEtatSync((s) => s.etat);
  const pret = charge && (!getSupabaseClient() || (etatSync !== "inactif" && etatSync !== "en_cours"));

  // Rouverte à la demande depuis le Profil : toutes les nouveautés, sur n'importe quelle page.
  const [manuel, setManuel] = useState(false);
  useEffect(() => {
    const ouvrir = () => {
      setManuel(true);
      setListe(nouveautesDepuis(null));
    };
    window.addEventListener("renforcetoi:nouveautes", ouvrir);
    return () => window.removeEventListener("renforcetoi:nouveautes", ouvrir);
  }, []);

  // Le tutoriel a la priorité : relancé depuis le Profil, il ferme la fenêtre et la visite.
  useEffect(() => {
    const ceder = () => {
      dejaMontree.current = true;
      setListe([]);
      useVisiteNouveautes.getState().set(null);
    };
    window.addEventListener("renforcetoi:tutoriel", ceder);
    return () => window.removeEventListener("renforcetoi:tutoriel", ceder);
  }, []);

  useEffect(() => {
    if (!pret || pathname !== "/" || etape !== null || dejaMontree.current) return;
    // Première connexion : le tutoriel passe seul. Les nouveautés actuelles sont
    // considérées comme vues, et rien ne s'affiche même une fois le tutoriel fini
    // (pas de fenêtre juste après) : la prochaine mise à jour sera montrée normalement.
    if (!tutoFait) {
      localStorage.setItem(CLE_VERSION_VUE, versionCourante());
      dejaMontree.current = true;
      return;
    }
    const vue = localStorage.getItem(CLE_VERSION_VUE);
    dejaMontree.current = true;
    setListe(TOUJOURS_AFFICHER ? nouveautesDepuis(null) : nouveautesDepuis(vue));
  }, [pret, pathname, tutoFait, etape]);

  const marquerVu = () => {
    localStorage.setItem(CLE_VERSION_VUE, versionCourante());
    setListe([]);
    setManuel(false);
  };

  // Visite : chaque étape s'affiche sur sa page (navigation automatique).
  const e = etape !== null ? ETAPES_VISITE[etape] : null;
  useEffect(() => {
    if (e && pathname !== e.page) router.push(e.page);
  }, [e, pathname, router]);

  if (e) {
    const fin = () => {
      setEtape(null);
      router.push("/");
    };
    const derniere = etape === ETAPES_VISITE.length - 1;
    if (pathname !== e.page) return <div className="fixed inset-0 z-[70] bg-black/55" />;
    return (
      <Projecteur
        key={etape}
        selecteur={e.selecteur}
        defiler={e.defiler}
        label={`Nouveautés : ${e.titre}`}
        entete={`${etape! + 1} / ${ETAPES_VISITE.length} · ${e.titre}`}
        texte={e.texte}
        pied={
          <>
            <button onClick={fin} className="text-xs text-neutral-400 underline">
              Quitter
            </button>
            {etape! > 0 && (
              <button onClick={() => setEtape(etape! - 1)} className="ml-auto rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-600">
                Retour
              </button>
            )}
            <button
              onClick={() => (derniere ? fin() : setEtape(etape! + 1))}
              className={`${etape! > 0 ? "" : "ml-auto "}rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white`}
            >
              {derniere ? "Terminer" : "Suivant"}
            </button>
          </>
        }
      />
    );
  }

  if (liste.length === 0 || (pathname !== "/" && !manuel)) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 px-5" role="dialog" aria-label="Quoi de neuf ?">
      <div className="pop relative w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
        <button onClick={marquerVu} aria-label="Fermer et ne plus afficher" className="absolute right-3 top-3 rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100">
          <X size={18} />
        </button>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-600">Mise à jour · v{versionCourante()}</p>
        <h2 className="mt-0.5 text-lg font-bold">Quoi de neuf ? ✨</h2>
        <ul className="mt-3 max-h-[50dvh] space-y-2.5 overflow-y-auto">
          {liste.map((n) => (
            <li key={n.titre} className="flex gap-3">
              <span className="text-2xl leading-none">{n.emoji}</span>
              <div>
                <p className="text-sm font-semibold">{n.titre}</p>
                <p className="text-xs leading-relaxed text-neutral-600">{n.texte}</p>
              </div>
            </li>
          ))}
        </ul>
        <button
          onClick={() => {
            marquerVu();
            setEtape(0);
          }}
          className="mt-4 w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white"
        >
          Voir les changements
        </button>
      </div>
    </div>
  );
}
