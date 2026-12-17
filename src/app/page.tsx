"use client";
import Link from "next/link";
import { useStore, getProchaineSession } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";
import { labelObjectif } from "@/lib/programGenerator";
import SessionCard from "@/components/SessionCard";
import { Flame, Target, Plus, Snowflake } from "lucide-react";
import { getAvatar } from "@/lib/avatars";
import { useMemo } from "react";
import { computeStats, defisSemaine, titreNiveau, JALONS } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import DefisSemaine from "@/components/DefisSemaine";
import BandeauRetard from "@/components/BandeauRetard";

export default function AccueilPage() {
  const { profile, programs } = useStore(useShallow((s) => ({ profile: s.profile, programs: s.programs })));
  const programmeActif = programs.find((p) => p.statut === "actif");
  const prochaine = getProchaineSession(programs);
  const stats = useMemo(() => computeStats(programs, extrasDepuisCodes(profile.codesActives)), [programs, profile.codesActives]);
  const defis = useMemo(() => defisSemaine(stats), [stats]);
  const { niveau } = stats;
  const prochainJalon = JALONS.find((j) => !stats.jalons.includes(j.id));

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
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1.5 text-orange-700" title="Série de séances">
            <Flame size={16} />
            <span className="text-sm font-semibold">{stats.streak}</span>
          </div>
          {stats.freezes > 0 && (
            <div className="flex items-center gap-0.5 rounded-full bg-sky-100 px-2.5 py-1.5 text-sky-700" title="Jetons de gel : protègent ta série en cas de séance manquée">
              <Snowflake size={14} />
              <span className="text-sm font-semibold">{stats.freezes}</span>
            </div>
          )}
        </div>
      </header>

      <section className="mb-4 rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-bold">
            Niveau {niveau.niveau} <span className="font-semibold text-neutral-500">· {titreNiveau(niveau.niveau, profile.genre)}</span>
          </p>
          <p className="text-xs text-neutral-400">{stats.xp} XP</p>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
          <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-500" style={{ width: `${Math.round(niveau.progression * 100)}%` }} />
        </div>
        <p className="mt-1 text-[11px] text-neutral-400">
          {niveau.xpSuivant ? `Encore ${niveau.xpSuivant - stats.xp} XP avant le niveau ${niveau.niveau + 1}` : "Niveau maximum atteint !"}
        </p>
        {prochainJalon && (
          <p className="mt-1 text-[11px] text-neutral-500">
            Prochain jalon : {prochainJalon.emoji} {prochainJalon.titre} <span className="font-semibold text-violet-600">+{prochainJalon.xp} XP</span>
          </p>
        )}
      </section>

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
          <BandeauRetard programme={programmeActif} />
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

          <DefisSemaine defis={defis} />

          <section className="mt-6 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-orange-600">{profile.totalSeancesCompletees}</p>
              <p className="text-[11px] text-neutral-500">Séances au total</p>
            </div>
            <div className="rounded-xl bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-violet-600">{stats.streakRecord}</p>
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
