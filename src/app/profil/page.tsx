"use client";
import { useEffect, useMemo, useState } from "react";

import { useStore } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";
import { labelObjectif, DUREES_POSSIBLES } from "@/lib/programGenerator";
import { getSupabaseClient } from "@/lib/supabase/client";
import { naviguerEnRechargeant } from "@/lib/navigation";
import { AVATAR_OPTIONS, getAvatar } from "@/lib/avatars";
import Link from "next/link";
import { Bell, Plus, Award, Dumbbell, LogOut, Lock, UserRound, Shield } from "lucide-react";
import { computeStats, avatarsTries, AVATAR_DEBLOCAGES } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import { Genre } from "@/types";
import CodeSecret from "@/components/CodeSecret";
import ThemeToggle from "@/components/ThemeToggle";
import IndicateurSync from "@/components/IndicateurSync";
import ModifierMotDePasse from "@/components/ModifierMotDePasse";

export default function ProfilPage() {
  const { profile, programs, updateProfile, setProgramActif, setDureeMax } = useStore(
    useShallow((s) => ({ profile: s.profile, programs: s.programs, updateProfile: s.updateProfile, setProgramActif: s.setProgramActif, setDureeMax: s.setDureeMax }))
  );
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [choixAvatarOuvert, setChoixAvatarOuvert] = useState(false);
  const avatar = getAvatar(profile.avatarId);
  const programmeActif = programs.find((p) => p.statut === "actif");
  const stats = useMemo(() => computeStats(programs, extrasDepuisCodes(profile.codesActives)), [programs, profile.codesActives]);
  const [avatarVerrouille, setAvatarVerrouille] = useState<string | null>(null);
  const avatars = useMemo(() => avatarsTries(stats), [stats]);
  const nbDebloques = avatars.filter((a) => a.debloque).length;
  const supabaseActif = Boolean(getSupabaseClient());
  const [estAdmin, setEstAdmin] = useState(false);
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
          <button
            onClick={() => setChoixAvatarOuvert((v) => !v)}
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl ${avatar.bg}`}
            aria-label="Changer d'avatar"
          >
            {avatar.emoji}
          </button>
          <div>
            <p className="font-semibold">{profile.prenom}</p>
            <p className="text-xs text-neutral-500">
              Membre depuis {new Date(profile.dateInscription).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
            </p>
            <button onClick={() => setChoixAvatarOuvert((v) => !v)} className="mt-0.5 text-xs font-semibold text-orange-600">
              Changer d&apos;avatar
            </button>
          </div>
        </div>

        {choixAvatarOuvert && (
          <div className="mt-4 border-t border-neutral-100 pt-4">
            <p className="mb-2 text-xs text-neutral-500">
              {nbDebloques}/{AVATAR_OPTIONS.length} avatars débloqués · touche un cadenas pour voir comment l&apos;obtenir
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
                    className={`relative flex aspect-square items-center justify-center rounded-full text-xl ${ok ? a.bg : "bg-neutral-200"} ${
                      a.id === profile.avatarId ? "ring-2 ring-offset-2 ring-neutral-800" : ""
                    } ${avatarVerrouille === a.id ? "ring-2 ring-offset-2 ring-sky-400" : ""}`}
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
                🔒 Pour débloquer {getAvatar(avatarVerrouille).emoji} : {AVATAR_DEBLOCAGES[avatarVerrouille]?.label ?? "avatar secret, uniquement avec un code"}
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
            <button
              key={p.id}
              onClick={() => setProgramActif(p.id)}
              className={`w-full rounded-xl border p-3 text-left text-sm ${p.statut === "actif" ? "border-orange-300 bg-orange-50" : "border-neutral-200 bg-white"}`}
            >
              <p className="font-semibold">{p.nom}</p>
              <p className="text-xs text-neutral-500">
                {labelObjectif(p.objectif)} · {p.sessions.filter((s) => s.status === "faite").length}/{p.sessions.length} séances
              </p>
            </button>
          ))}
        </div>
        {programmeActif && (
          <div className="mt-3 rounded-xl bg-white p-3 shadow-sm">
            <p className="text-sm font-medium">Durée maximale des séances</p>
            <p className="mb-2 text-xs text-neutral-400">S&apos;applique aux séances à venir de « {programmeActif.nom} ».</p>
            <div className="grid grid-cols-6 gap-1.5">
              {DUREES_POSSIBLES.map((d) => (
                <button
                  key={d}
                  onClick={() => setDureeMax(programmeActif.id, d)}
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    (programmeActif.dureeMaxMinutes ?? 0) === d ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 text-neutral-600"
                  }`}
                >
                  {d} min
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <Award size={16} /> Badges ({profile.badges.length})
        </h2>
        {profile.badges.length === 0 ? (
          <p className="text-sm text-neutral-400">Complète des séances pour débloquer tes premiers badges !</p>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {profile.badges.map((b) => (
              <div key={b.id} className="flex flex-col items-center rounded-xl bg-white p-2 text-center shadow-sm">
                <span className="text-2xl">{b.emoji}</span>
                <span className="mt-1 text-[10px] font-medium leading-tight">{b.nom}</span>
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

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
          <Bell size={16} /> Rappels d&apos;entraînement
        </h2>
        <label className="mb-3 flex items-center justify-between text-sm">
          Notifications activées
          <input
            type="checkbox"
            checked={profile.notificationsActivees}
            onChange={(e) => updateProfile({ notificationsActivees: e.target.checked })}
            className="h-5 w-5 accent-orange-500"
          />
        </label>
        <label className="flex items-center justify-between text-sm">
          Heure du rappel
          <input
            type="time"
            value={profile.heureRappel}
            onChange={(e) => updateProfile({ heureRappel: e.target.value })}
            disabled={!profile.notificationsActivees}
            className="rounded-lg border border-neutral-200 p-1.5 text-sm"
          />
        </label>
      </section>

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

      <IndicateurSync />
      <p className="mt-2 text-center text-[11px] text-neutral-400">RenforceToi v{process.env.NEXT_PUBLIC_APP_VERSION} · application privée</p>
    </main>
  );
}
