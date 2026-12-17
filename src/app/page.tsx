"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Flame, Plus, Snowflake, Target } from "lucide-react";
import clsx from "clsx";
import { useStore, getProchaineSession } from "@/lib/store";
import { labelObjectif } from "@/lib/programGenerator";
import Avatar from "@/components/Avatar";
import SessionCard from "@/components/SessionCard";
import { Pixels } from "@/components/Oeufs";
import { ESPECES, spriteOeuf } from "@/lib/compagnon";
import DefisSemaine from "@/components/DefisSemaine";
import BandeauRetard from "@/components/BandeauRetard";
import { computeStats, defisSemaine, titreNiveau, todayISO, addDays, weekStart } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import { PARCOURS } from "@/lib/parcours";
import { getAvatar } from "@/lib/avatars";
import { getCadre } from "@/lib/cadres";


const JOURS = ["L", "M", "M", "J", "V", "S", "D"];

export default function AccueilPage() {
  const { profile, programs } = useStore(useShallow((s) => ({ profile: s.profile, programs: s.programs })));
  const programmeActif = programs.find((p) => p.statut === "actif");
  const prochaine = getProchaineSession(programs);
  const stats = useMemo(() => computeStats(programs, extrasDepuisCodes(profile.codesActives)), [programs, profile.codesActives]);
  const defis = useMemo(() => defisSemaine(stats), [stats]);
  const today = todayISO();
  const { niveau } = stats;

  // Prochaine récompense du parcours (une par niveau).
  const recompense = PARCOURS[niveau.niveau - 1];
  const recompenseTexte = recompense ? (recompense.type === "avatar" ? `l'avatar ${getAvatar(recompense.id).emoji}` : `le cadre ${getCadre(recompense.id).nom}`) : null;

  // Semaine en cours, jour par jour.
  const lundi = weekStart(today);
  const semaine = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(lundi, i);
    const seances = programmeActif?.sessions.filter((s) => s.date === date) ?? [];
    return { date, seances, faite: seances.some((s) => s.status === "faite"), ratee: seances.some((s) => s.status === "manquee" || (s.status !== "faite" && date < today)) };
  });
  const faitesSemaine = semaine.filter((j) => j.faite).length;
  const prevuesSemaine = semaine.filter((j) => j.seances.length).length;

  const totalSeances = programmeActif?.sessions.length ?? 0;
  const seancesFaites = programmeActif?.sessions.filter((s) => s.status === "faite").length ?? 0;
  const joursCourse = programmeActif ? Math.max(0, Math.round((new Date(`${programmeActif.dateCompetition}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000)) : 0;

  const d = (i: number) => ({ animationDelay: `${i * 70}ms` });
  const oeufEnAttente = !!profile.compagnon && !profile.compagnon.eclos;
  const heure = new Date().getHours();
  const salutation = heure < 5 ? "Bonne nuit" : heure < 12 ? "Bonjour" : heure < 18 ? "Bon après-midi" : "Bonsoir";

  // Les barres partent de 0 puis se remplissent (transition CSS) après le premier affichage.
  const [rempli, setRempli] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setRempli(true), 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <main className="px-4 pb-6 pt-6">
      {/* Œuf pas encore éclos : bulle de BD bloquante qui montre la pastille du compagnon. */}
      {oeufEnAttente && (
        <>
          <div className="fixed inset-0 z-[60] bg-black/55" aria-hidden="true" />
        </>
      )}
      {/* En-tête : salutation selon l'heure, contexte du jour, devise personnelle */}
      <header className={clsx("apparait mb-4", oeufEnAttente && "pointer-events-none relative z-[61]")} style={d(0)}>
        <div className="flex items-center gap-3">
          <Link href="/profil" aria-label="Profil">
            <Avatar avatarId={profile.avatarId} cadreId={profile.cadreId} taille="sm" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold">
              {salutation} {profile.prenom}
            </h1>
            {programmeActif ? (
              <div className="mt-1">
                <div className="flex items-baseline justify-between text-[11px] text-neutral-500">
                  <span className="truncate">
                    {labelObjectif(programmeActif.objectif)} · J-{joursCourse}
                  </span>
                  <span className="tabular-nums">
                    {seancesFaites}/{totalSeances}
                  </span>
                </div>
                <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-neutral-100">
                  <div
                    className="barre-vivante relative h-full rounded-full transition-[width] duration-1000 ease-out"
                    style={{ width: rempli && totalSeances ? `${Math.round((seancesFaites / totalSeances) * 100)}%` : 0 }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-neutral-500">Prêt·e à créer ton programme ?</p>
            )}
          </div>
          {profile.compagnon && (
            <span className={clsx("relative", oeufEnAttente && "pointer-events-auto")}>
            <Link
              href="/compagnon"
              aria-label={profile.compagnon.eclos ? `Voir ${profile.compagnon.nom}` : "Voir mon œuf"}
              className={clsx("flex h-9 w-9 items-center justify-center rounded-full bg-[#dfe1d7]", oeufEnAttente && "relative z-[61] ring-4 ring-amber-400 px-secoue")}
            >
              <Pixels rows={profile.compagnon.eclos ? ESPECES[profile.compagnon.espece].a : spriteOeuf(profile.compagnon.espece)} className="h-7 w-7" />
            </Link>
          <div role="dialog" aria-label="Ton œuf va éclore" className="pop absolute -right-2 top-12 z-[61] w-60 text-left">
            <div className="relative rounded-[22px] border-[3px] border-neutral-900 bg-white p-4 font-mono text-sm text-neutral-900 shadow-[4px_4px_0_#171717]">
              <span className="absolute -top-[14px] right-[12px] h-0 w-0 border-x-[12px] border-b-[14px] border-x-transparent border-b-neutral-900" />
              <span className="absolute -top-[9px] right-[15px] h-0 w-0 border-x-[9px] border-b-[11px] border-x-transparent border-b-white" />
              <p className="font-bold">Crac… crac… 🥚</p>
              <p className="mt-1 text-xs leading-relaxed">Ton œuf est sur le point d&apos;éclore ! Va vite le voir.</p>
              <Link href="/compagnon" className="mt-3 block rounded-lg bg-neutral-900 py-2 text-center text-xs font-bold text-white">
                Voir mon œuf →
              </Link>
            </div>
          </div>
            </span>
          )}
          <div className="flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-orange-700" title="Série de séances">
            <Flame size={15} className={clsx(stats.streak > 0 && "anim-flamme")} />
            <span className="text-sm font-bold">{stats.streak}</span>
          </div>
          {stats.freezes > 0 && (
            <div className="flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-1 text-sky-700" title="Jetons de gel">
              <Snowflake size={13} />
              <span className="text-sm font-semibold">{stats.freezes}</span>
            </div>
          )}
        </div>
      </header>

      {!programmeActif ? (
        <div className="apparait rounded-2xl border border-dashed border-neutral-300 bg-white p-6 text-center" style={d(1)}>
          <Target className="mx-auto mb-3 text-orange-500" size={32} />
          <h2 className="font-semibold">Aucun programme actif</h2>
          <p className="mt-1 text-sm text-neutral-500">Crée ton programme de renforcement adapté à ton objectif de course.</p>
          <Link href="/programmes/nouveau" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white">
            <Plus size={16} /> Créer un programme
          </Link>
        </div>
      ) : (
        <>
          <BandeauRetard programme={programmeActif} />

          {/* Séance à faire : même carte que dans Planning, mise en avant */}
          <div className="apparait" style={d(1)}>
            {prochaine ? (
              <SessionCard session={prochaine} enAvant />
            ) : (
              <p className="rounded-2xl bg-white p-4 text-sm text-neutral-500 shadow-sm">Toutes les séances programmées sont terminées, bravo ! 🎉</p>
            )}
          </div>

          {/* Niveau : ligne compacte */}
          <section className="apparait mt-4 rounded-2xl bg-white p-4 shadow-sm" style={d(2)}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-semibold">
                Niveau {niveau.niveau} <span className="font-normal text-neutral-500">· {titreNiveau(niveau.niveau, profile.genre)}</span>
              </span>
              <span className="text-xs tabular-nums text-neutral-400">
                {Math.max(0, stats.xp - niveau.xpNiveau)} / {(niveau.xpSuivant ?? 0) - niveau.xpNiveau} XP
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-500 transition-[width] duration-1000 ease-out"
                style={{ width: rempli ? `${Math.round(niveau.progression * 100)}%` : 0 }}
              />
            </div>
            <p className="mt-1.5 text-xs text-neutral-500">
              {recompenseTexte ? (
                <>
                  Prochain niveau : 🎁 {recompenseTexte}
                </>
              ) : (
                "Une séance rapporte environ 300 XP."
              )}
            </p>
          </section>

          {/* Semaine en cours */}
          <section className="apparait mt-4 rounded-2xl bg-white p-4 shadow-sm" style={d(3)}>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-neutral-700">Ma semaine</h3>
              <span className="text-xs text-neutral-400">
                {faitesSemaine}/{prevuesSemaine} séance{prevuesSemaine > 1 ? "s" : ""}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {semaine.map((j, i) => (
                <div key={j.date} className="flex flex-col items-center gap-1">
                  <span className={clsx("text-[10px] font-medium", j.date === today ? "text-orange-600" : "text-neutral-400")}>{JOURS[i]}</span>
                  <span
                    className={clsx(
                      "flex h-9 w-9 items-center justify-center rounded-full text-sm",
                      j.faite
                        ? "pop bg-emerald-500 text-white"
                        : j.ratee
                          ? "bg-rose-100 text-rose-500"
                          : j.seances.length
                            ? "border-2 border-dashed border-orange-300 text-orange-500"
                            : "bg-neutral-50 text-neutral-300",
                      j.date === today && !j.faite && "ring-2 ring-orange-400 ring-offset-2"
                    )}
                    style={j.faite ? { animationDelay: `${300 + i * 60}ms` } : undefined}
                  >
                    {j.faite ? "✓" : j.ratee ? "✕" : j.seances.length ? "•" : ""}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <div className="apparait" style={d(5)}>
            <DefisSemaine defis={defis} mission={stats.missionCourante} />
          </div>

        </>
      )}
    </main>
  );
}
