"use client";
import { useEffect, useMemo, useState } from "react";

import { useStore } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";
import { labelObjectif } from "@/lib/programGenerator";
import { getSupabaseClient } from "@/lib/supabase/client";
import { naviguerEnRechargeant } from "@/lib/navigation";
import { AVATAR_OPTIONS, AVATAR_TUTORIEL, getAvatar } from "@/lib/avatars";
import Link from "next/link";
import { Pencil, Plus, Award, Dumbbell, LogOut, Lock, UserRound, Shield, Trash2 } from "lucide-react";
import { computeStats, avatarsTries, AVATAR_DEBLOCAGES } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import { Genre, Program } from "@/types";
import CodeSecret from "@/components/CodeSecret";
import ThemeToggle from "@/components/ThemeToggle";
import RappelsPush from "@/components/RappelsPush";
import SignalerProbleme from "@/components/SignalerProbleme";
import SupprimerCompte from "@/components/SupprimerCompte";
import MesDonnees from "@/components/MesDonnees";
import ExercicesBloques from "@/components/ExercicesBloques";
import ReglagesProgramme from "@/components/ReglagesProgramme";
import Avatar from "@/components/Avatar";
import { CADRES, cadreDebloque } from "@/lib/cadres";
import { etatBadges, nombrePaliers, COULEUR_PALIER } from "@/lib/badges";
import IndicateurSync from "@/components/IndicateurSync";
import ModifierMotDePasse from "@/components/ModifierMotDePasse";

export default function ProfilPage() {
  const { profile, programs, updateProfile, setProgramActif, deleteProgram } = useStore(
    useShallow((s) => ({ profile: s.profile, programs: s.programs, updateProfile: s.updateProfile, setProgramActif: s.setProgramActif, deleteProgram: s.deleteProgram }))
  );
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [choixAvatarOuvert, setChoixAvatarOuvert] = useState(false);
  const programmeActif = programs.find((p) => p.statut === "actif");
  const [programmeEdite, setProgrammeEdite] = useState<string | null>(null);
  const [reglagesEnregistres, setReglagesEnregistres] = useState(false);
  const [programmeASupprimer, setProgrammeASupprimer] = useState<Program | null>(null);
  const [avatarVerrouille, setAvatarVerrouille] = useState<string | null>(null);
  const [estAdmin, setEstAdmin] = useState(false);
  // Comptes admin : tous les avatars et cadres sont débloqués (cosmétique uniquement ;
  // l'XP, les niveaux et les badges restent ceux réellement gagnés).
  const extras = useMemo(() => {
    const e = extrasDepuisCodes(profile.codesActives);
    if (estAdmin) {
      AVATAR_OPTIONS.forEach((a) => e.avatars.add(a.id));
      CADRES.forEach((c) => e.cadres.add(c.id));
    }
    return e;
  }, [profile.codesActives, estAdmin]);
  const stats = useMemo(() => computeStats(programs, extras), [programs, extras]);
  const avatars = useMemo(() => avatarsTries(stats), [stats]);
  const nbDebloques = avatars.filter((a) => a.debloque).length;
  const badges = useMemo(() => etatBadges(programs), [programs]);
  const [cadreVerrouille, setCadreVerrouille] = useState<string | null>(null);
  const supabaseActif = Boolean(getSupabaseClient());
  useEffect(() => {
    if (!supabaseActif) return;
    fetch("/api/compte/statut", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setEstAdmin(!!d?.admin))
      .catch(() => {});
  }, [supabaseActif]);

  async function handleDeconnexion() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setDeconnexionEnCours(true);
    await supabase.auth.signOut();
    naviguerEnRechargeant("/login");
  }

  return (
    <main className="px-4 pt-6">
      <h1 className="mb-4 text-xl font-bold">Profil</h1>

      <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => setChoixAvatarOuvert((v) => !v)} className="shrink-0 p-1" aria-label="Changer d'avatar">
            <Avatar avatarId={profile.avatarId} cadreId={profile.cadreId} taille="md" />
          </button>
          <div>
            <p className="font-semibold">{profile.prenom}</p>
            <p className="text-xs text-neutral-500">
              Membre depuis {new Date(profile.dateInscription).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
            </p>
            <button onClick={() => setChoixAvatarOuvert((v) => !v)} className="mt-0.5 text-xs font-semibold text-orange-600">
              Changer d&apos;avatar ou de cadre
            </button>
          </div>
        </div>

        {choixAvatarOuvert && (
          <div className="mt-4 border-t border-neutral-100 pt-4">
            <p className="mb-2 text-xs text-neutral-500">
              {nbDebloques}/{avatars.length} avatars débloqués · touche un cadenas pour voir comment l&apos;obtenir
            </p>
            <div className="grid grid-cols-6 gap-2">
              {avatars.map(({ avatar: a, debloque: ok }) => {
                return (
                  <button
                    key={a.id}
                    onClick={() => {
                      if (!ok) {
                        setAvatarVerrouille(a.id);
                        return;
                      }
                      updateProfile({ avatarId: a.id });
                      setAvatarVerrouille(null);
                      setChoixAvatarOuvert(false);
                    }}
                    className={`relative flex aspect-square items-center justify-center rounded-full text-xl ${ok ? "" : "bg-neutral-200"} ${
                      a.id === getAvatar(profile.avatarId).id ? "ring-2 ring-offset-2 ring-neutral-800" : ""
                    } ${avatarVerrouille === a.id ? "ring-2 ring-offset-2 ring-sky-400" : ""}`}
                    style={ok ? { background: a.fond } : undefined}
                    aria-label={ok ? a.id : `${a.id} (verrouillé)`}
                  >
                    <span className={ok ? "" : "opacity-40 brightness-0"}>{a.emoji}</span>
                    {!ok && <Lock size={12} className="absolute bottom-0 right-0 rounded-full bg-white p-0.5 text-neutral-500" />}
                  </button>
                );
              })}
            </div>
            {avatarVerrouille && (
              <p className="mt-3 rounded-xl bg-sky-50 p-2.5 text-xs text-sky-800">
                🔒 Pour débloquer {getAvatar(avatarVerrouille).emoji} : {AVATAR_DEBLOCAGES[avatarVerrouille]?.label ?? (avatarVerrouille === AVATAR_TUTORIEL ? "terminer le tutoriel (Profil → Revoir le tutoriel)" : "avatar secret, uniquement avec un code")}
              </p>
            )}

            <p className="mb-2 mt-5 text-xs text-neutral-500">
              Cadres · {CADRES.filter((c) => cadreDebloque(c, stats, extras.cadres)).length}/{CADRES.length} débloqués
            </p>
            <div className="grid grid-cols-4 gap-3">
              {CADRES.map((c) => {
                const ok = cadreDebloque(c, stats, extras.cadres);
                const actif = (profile.cadreId ?? "aucun") === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => (ok ? (updateProfile({ cadreId: c.id }), setCadreVerrouille(null)) : setCadreVerrouille(c.id))}
                    className={`relative flex flex-col items-center gap-1 rounded-xl p-1.5 ${actif ? "bg-orange-50 ring-2 ring-orange-400" : ""}`}
                    aria-label={ok ? `Cadre ${c.nom}` : `Cadre ${c.nom} (verrouillé)`}
                  >
                    <span className={ok ? "" : "opacity-30 grayscale"}>
                      <Avatar avatarId={profile.avatarId} cadreId={c.id} taille="sm" />
                    </span>
                    {!ok && <Lock size={12} className="absolute right-1 top-1 rounded-full bg-white p-0.5 text-neutral-500" />}
                    <span className="text-[10px] leading-tight text-neutral-600">{c.nom}</span>
                  </button>
                );
              })}
            </div>
            {cadreVerrouille && (
              <p className="mt-3 rounded-xl bg-sky-50 p-2.5 text-xs text-sky-800">
                🔒 Cadre « {CADRES.find((c) => c.id === cadreVerrouille)?.nom} » : {CADRES.find((c) => c.id === cadreVerrouille)?.label}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-700">Mes programmes</h2>
          <Link href="/programmes/nouveau" className="flex items-center gap-1 text-xs font-semibold text-orange-600">
            <Plus size={14} /> Nouveau
          </Link>
        </div>
        <div className="space-y-2">
          {programs.length === 0 && <p className="text-sm text-neutral-400">Aucun programme pour l&apos;instant.</p>}
          {programs.map((p) => (
            <div
              key={p.id}
              className={`flex items-stretch rounded-xl border text-sm ${p.statut === "actif" ? "border-orange-300 bg-orange-50" : "border-neutral-200 bg-white"}`}
            >
              <button onClick={() => setProgramActif(p.id)} className="min-w-0 flex-1 p-3 text-left">
                <p className="flex items-center gap-2 font-semibold">
                  <span className="truncate">{p.nom}</span>
                  {p.statut === "actif" && <span className="shrink-0 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] text-orange-700">Actif</span>}
                </p>
                <p className="text-xs text-neutral-500">
                  {labelObjectif(p.objectif)} · {p.sessions.filter((s) => s.status === "faite").length}/{p.sessions.length} séances
                </p>
              </button>
              <button
                onClick={() => setProgrammeEdite(programmeEdite === p.id ? null : p.id)}
                className={`flex w-10 shrink-0 items-center justify-center ${programmeEdite === p.id ? "text-orange-600" : "text-neutral-400"}`}
                aria-label={`Modifier le programme ${p.nom}`}
                data-visite="reglages"
                aria-expanded={programmeEdite === p.id}
              >
                <Pencil size={16} />
              </button>
              <button
                onClick={() => setProgrammeASupprimer(p)}
                className="flex w-11 shrink-0 items-center justify-center text-neutral-400"
                aria-label={`Supprimer le programme ${p.nom}`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {programs.length > 1 && <p className="text-[11px] text-neutral-400">Touche un programme pour le rendre actif.</p>}
        </div>
        {(() => {
          const p = programs.find((x) => x.id === programmeEdite);
          return p ? (
            <ReglagesProgramme
              key={`${p.id}-${p.maj ?? ""}`}
              programme={p}
              onEnregistre={() => {
                setProgrammeEdite(null);
                setReglagesEnregistres(true);
                setTimeout(() => setReglagesEnregistres(false), 4000);
              }}
            />
          ) : null;
        })()}
        {reglagesEnregistres && (
          <p role="status" className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            ✅ Séances à venir mises à jour. Les séances passées n&apos;ont pas changé.
          </p>
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <Award size={16} /> Badges ({nombrePaliers(badges)}/{badges.length * 3})
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {badges.map((b) => {
            const progres = b.prochainSeuil ? (b.valeur - b.seuilPrecedent) / (b.prochainSeuil - b.seuilPrecedent) : 1;
            return (
              <div key={b.id} className="flex flex-col items-center rounded-xl bg-white p-2 text-center shadow-sm">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full p-[3px]"
                  style={{ background: b.palier ? COULEUR_PALIER[b.palier] : "var(--color-neutral-200)" }}
                >
                  <span className={`flex h-full w-full items-center justify-center rounded-full bg-white text-xl ${b.palier ? "" : "opacity-40 grayscale"}`}>
                    {b.emoji}
                  </span>
                </span>
                <span className="mt-1 text-[11px] font-semibold leading-tight">{b.nom}</span>
                <span className="text-[10px] capitalize text-neutral-500">{b.palier ?? "à débloquer"}</span>
                {b.prochainSeuil && (
                  <>
                    <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
                      <span className="block h-full rounded-full bg-sky-400" style={{ width: `${Math.round(Math.min(1, progres) * 100)}%` }} />
                    </span>
                    <span className="mt-0.5 text-[9px] leading-tight text-neutral-400">
                      {b.valeur}/{b.prochainSeuil} {b.unite}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">🏅 Médailles du mois ({stats.medailles.length})</h2>
        {stats.medailles.length === 0 ? (
          <p className="text-sm text-neutral-400">Réussis la mission du mois (sur l&apos;accueil) pour gagner ta première médaille.</p>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {stats.medailles.map((m) => (
              <div key={m.mois} className="flex flex-col items-center rounded-xl bg-white p-2 text-center shadow-sm">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full p-[3px]"
                  style={{ background: "conic-gradient(#b8860b, #fff3b0, #c99a06, #ffe27a, #b8860b)" }}
                >
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-xl">{m.emoji}</span>
                </span>
                <span className="mt-1 text-[10px] font-medium capitalize leading-tight">{m.titre.replace("Médaille de ", "")}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <ThemeToggle />

      <CodeSecret />

      <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <UserRound size={16} /> Genre
        </h2>
        <p className="mb-3 text-xs text-neutral-400">Sert uniquement à accorder les textes de l&apos;app (titres de niveau, bilans…).</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["femme", "Femme"],
              ["homme", "Homme"],
              ["non_renseigne", "Non renseigné"],
            ] as [Genre, string][]
          ).map(([g, label]) => (
            <button
              key={g}
              onClick={() => updateProfile({ genre: g })}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                (profile.genre ?? "non_renseigne") === g ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 text-neutral-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <Dumbbell size={16} /> Matériel
        </h2>
        <label className="flex items-center justify-between text-sm">
          <span>
            Utiliser des charges additionnelles
            <br />
            <span className="text-xs text-neutral-400">Haltères, kettlebell, élastique... Sinon, toutes les séances restent au poids du corps.</span>
          </span>
          <input
            type="checkbox"
            checked={profile.chargeActivee}
            onChange={(e) => updateProfile({ chargeActivee: e.target.checked })}
            className="ml-3 h-5 w-5 shrink-0 accent-orange-500"
          />
        </label>
      </section>

      {profile.compagnon && (
      <Link href="/compagnon" className="mb-6 flex items-center justify-between rounded-2xl bg-white p-4 text-sm shadow-sm">
        <span>
          <span className="font-semibold">🐾 Mon compagnon</span>
          <span className="block text-xs text-neutral-400">{profile.compagnon ? `${profile.compagnon.nom} t'attend` : "Ton œuf t'attend !"}</span>
        </span>
        <span className="text-neutral-300">›</span>
      </Link>
      )}

      <RappelsPush />

      <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>
            Personnages fictifs dans le Club
            <span className="block text-xs text-neutral-400">Noé, Léna et Hugo suivent ton programme à leur rythme pour te challenger.</span>
          </span>
          <input
            type="checkbox"
            checked={!profile.masquerPersonnages}
            onChange={(e) => updateProfile({ masquerPersonnages: !e.target.checked })}
            className="h-5 w-5 shrink-0 accent-orange-500"
          />
        </label>
      </section>

      <div className="mt-6">
        <ExercicesBloques />
      </div>

      {estAdmin && (
        <Link href="/admin" className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white">
          <Shield size={16} /> Administration
        </Link>
      )}

      {supabaseActif && (
        <div className="mt-6">
          <ModifierMotDePasse />
        </div>
      )}

      {supabaseActif && (
        <button
          onClick={handleDeconnexion}
          disabled={deconnexionEnCours}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white py-3 text-sm font-semibold text-red-600 disabled:opacity-60"
        >
          <LogOut size={16} /> {deconnexionEnCours ? "Déconnexion..." : "Se déconnecter"}
        </button>
      )}

      <MesDonnees />
      <button
        onClick={() => window.dispatchEvent(new Event("renforcetoi:nouveautes"))}
        className="mt-3 w-full rounded-xl border border-neutral-200 bg-white py-3 text-sm font-medium text-neutral-600"
      >
        ✨ Voir les nouveautés
      </button>
      <button
        onClick={() => window.dispatchEvent(new Event("renforcetoi:tutoriel"))}
        className="mt-3 w-full rounded-xl border border-neutral-200 bg-white py-3 text-sm font-medium text-neutral-600"
      >
        🎓 {profile.tutoFait ? "Refaire le tutoriel" : "Faire le tutoriel (+100 XP et un avatar)"}
      </button>
      {supabaseActif && <SignalerProbleme />}
      {supabaseActif && <SupprimerCompte />}
      <Link href="/mentions-legales" className="mt-4 block text-center text-xs text-neutral-400 underline">
        Mentions légales et confidentialité
      </Link>

      <IndicateurSync />
      {programmeASupprimer && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => setProgrammeASupprimer(null)}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <p className="font-semibold">Supprimer « {programmeASupprimer.nom} » ?</p>
            <p className="mt-1 text-sm text-neutral-500">
              Le programme et ses {programmeASupprimer.sessions.length} séances seront supprimés définitivement, y compris les séances faites (elles ne
              compteront plus dans tes statistiques et ton XP). Action irréversible.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => setProgrammeASupprimer(null)} className="rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold">
                Annuler
              </button>
              <button
                onClick={() => {
                  deleteProgram(programmeASupprimer.id);
                  setProgrammeASupprimer(null);
                }}
                className="rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="mt-2 text-center text-[11px] text-neutral-400">RenforceToi v{process.env.NEXT_PUBLIC_APP_VERSION} · application privée</p>
    </main>
  );
}
