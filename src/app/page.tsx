"use client";
import Link from "next/link";
import { useStore, getProchaineSession } from "@/lib/store";
import { labelObjectif } from "@/lib/programGenerator";
import SessionCard from "@/components/SessionCard";
import { Flame, Target, Plus } from "lucide-react";
import { getAvatar } from "@/lib/avatars";

export default function AccueilPage() {
  const { profile, programs } = useStore();
  const programmeActif = programs.find((p) => p.statut === "actif");
  const prochaine = getProchaineSession(programs);

  const totalSeances = programmeActif?.sessions.length ?? 0;
  const seancesFaites = programmeActif?.sessions.filter((s) => s.status === "faite").length ?? 0;
  const progression = totalSeances > 0 ? Math.round((seancesFaites / totalSeances) * 100) : 0;

  const seancesSemaine = programmeActif
    ? programmeActif.sessions.filter((s) => {
        const now = new Date();
        const start = new Date(now);
        start.setDate(now.getDate() - now.getDay() + 1);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        const d = new Date(s.date);
        return d >= start && d <= end;
      })
    : [];
  const seancesSemaineFaites = seancesSemaine.filter((s) => s.status === "faite").length;

  return (
    <main className="px-4 pt-6">
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/profil"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${getAvatar(profile.avatarId).bg}`}
          >
            {getAvatar(profile.avatarId).emoji}
          </Link>
          <div>
            <p className="text-sm text-neutral-500">Bonjour</p>
            <h1 className="text-2xl font-bold">{profile.prenom}</h1>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1.5 text-orange-700">
          <Flame size={16} />
          <span className="text-sm font-semibold">{profile.streakActuelle}</span>
        </div>
      </header>

      {!programmeActif ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-6 text-center">
          <Target className="mx-auto mb-3 text-orange-500" size={32} />
          <h2 className="font-semibold">Aucun programme actif</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Crée ton premier programme de renforcement adapté à ton objectif de course.
          </p>
          <Link
            href="/programmes/nouveau"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus size={16} /> Créer un programme
          </Link>
        </div>
      ) : (
        <>
          <section className="rounded-2xl bg-gradient-to-br from-orange-500 to-violet-600 p-5 text-white shadow-sm">
            <p className="text-xs uppercase tracking-wide text-white/80">Objectif</p>
            <h2 className="text-lg font-bold">{labelObjectif(programmeActif.objectif)}</h2>
            <p className="mt-0.5 text-sm text-white/90">
              Compétition le {new Date(programmeActif.dateCompetition).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${progression}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-white/80">{progression}% du programme complété · {seancesSemaineFaites}/{seancesSemaine.length} séances cette semaine</p>
          </section>

          <section className="mt-6">
            <h3 className="mb-2 text-sm font-semibold text-neutral-700">Prochaine séance</h3>
            {prochaine ? (
              <SessionCard session={prochaine} />
            ) : (
              <p className="rounded-xl bg-white p-4 text-sm text-neutral-500">Toutes les séances programmées sont terminées, bravo !</p>
            )}
          </section>

          <section className="mt-6 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-orange-600">{profile.totalSeancesCompletees}</p>
              <p className="text-[11px] text-neutral-500">Séances au total</p>
            </div>
            <div className="rounded-xl bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-violet-600">{profile.streakRecord}</p>
              <p className="text-[11px] text-neutral-500">Record de série</p>
            </div>
            <div className="rounded-xl bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-emerald-600">{profile.badges.length}</p>
              <p className="text-[11px] text-neutral-500">Badges obtenus</p>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
