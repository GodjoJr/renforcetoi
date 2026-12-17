"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { labelObjectif } from "@/lib/programGenerator";
import { getSupabaseClient } from "@/lib/supabase/client";
import { AVATAR_OPTIONS, getAvatar } from "@/lib/avatars";
import Link from "next/link";
import { Bell, Plus, Award, Dumbbell, LogOut } from "lucide-react";

export default function ProfilPage() {
  const router = useRouter();
  const { profile, programs, updateProfile, setProgramActif } = useStore();
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [choixAvatarOuvert, setChoixAvatarOuvert] = useState(false);
  const avatar = getAvatar(profile.avatarId);
  const supabaseActif = Boolean(getSupabaseClient());

  async function handleDeconnexion() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setDeconnexionEnCours(true);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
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
          <div className="mt-4 grid grid-cols-6 gap-2 border-t border-neutral-100 pt-4">
            {AVATAR_OPTIONS.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  updateProfile({ avatarId: a.id });
                  setChoixAvatarOuvert(false);
                }}
                className={`flex aspect-square items-center justify-center rounded-full text-xl ${a.bg} ${
                  a.id === profile.avatarId ? "ring-2 ring-offset-2 ring-neutral-800" : ""
                }`}
                aria-label={a.id}
              >
                {a.emoji}
              </button>
            ))}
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

      {supabaseActif && (
        <button
          onClick={handleDeconnexion}
          disabled={deconnexionEnCours}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white py-3 text-sm font-semibold text-red-600 disabled:opacity-60"
        >
          <LogOut size={16} /> {deconnexionEnCours ? "Déconnexion..." : "Se déconnecter"}
        </button>
      )}

      <p className="mt-6 text-center text-[11px] text-neutral-400">RenforceToi · application privée</p>
    </main>
  );
}
