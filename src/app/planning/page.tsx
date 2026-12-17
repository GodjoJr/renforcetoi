"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";
import SessionCard from "@/components/SessionCard";
import SessionSwipe from "@/components/SessionSwipe";
import dynamic from "next/dynamic";
import { chargerActionsSeance, ouRepli } from "@/lib/modulesDifferes";
// Feuille d'actions chargée seulement quand on l'ouvre.
const ActionsSeance = dynamic(() => ouRepli(chargerActionsSeance().then((m) => m.default)));
import BandeauRetard from "@/components/BandeauRetard";
import { Session } from "@/types";
import { addDays, todayISO, toISO, weekStart } from "@/lib/gamification";
import { EXERCISE_TYPE_COLORS, EXERCISE_TYPE_LABELS, ExerciseType } from "@/types";
import { JOURS_SEMAINE_COURT } from "@/lib/utils";
import clsx from "clsx";
import { List, CalendarDays, Plus, ChevronLeft, ChevronRight, ChevronDown, ArrowLeftRight } from "lucide-react";

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export default function PlanningPage() {
  const { programs, swapSessions } = useStore(useShallow((s) => ({ programs: s.programs, swapSessions: s.swapSessions })));
  const [vue, setVue] = useState<"calendrier" | "liste">("liste");
  const [moisCourant, setMoisCourant] = useState(() => startOfMonth(new Date()));
  const [actionsPour, setActionsPour] = useState<Session | null>(null);
  const [echangeDepuis, setEchangeDepuis] = useState<Session | null>(null);
  const [voirTerminees, setVoirTerminees] = useState(false);

  const programmeActif = programs.find((p) => p.statut === "actif");
  const sessions = useMemo(
    () => (programmeActif ? [...programmeActif.sessions].sort((a, b) => a.date.localeCompare(b.date)) : []),
    [programmeActif]
  );

  const sessionsParDate = useMemo(() => {
    const map = new Map<string, typeof sessions>();
    for (const s of sessions) {
      map.set(s.date, [...(map.get(s.date) ?? []), s]);
    }
    return map;
  }, [sessions]);

  const today = todayISO();
  const typesPresents = useMemo(() => new Set(sessions.flatMap((s) => s.typesPrincipaux)), [sessions]);
  const finSemaine = addDays(weekStart(today), 6);
  const groupes = useMemo(() => {
    const aFaire = sessions.filter((s) => s.status === "a_venir" || s.status === "deplacee");
    return {
      retard: aFaire.filter((s) => s.date < today),
      aujourdhui: aFaire.filter((s) => s.date === today),
      semaine: aFaire.filter((s) => s.date > today && s.date <= finSemaine),
      plusTard: aFaire.filter((s) => s.date > finSemaine),
      terminees: sessions.filter((s) => s.status === "faite" || s.status === "manquee").reverse(),
    };
  }, [sessions, today, finSemaine]);

  if (!programmeActif) {
    return (
      <main className="px-4 pt-6">
        <h1 className="mb-4 text-xl font-bold">Planning</h1>
        <p className="rounded-xl bg-white p-4 text-sm text-neutral-500">
          Aucun programme actif.{" "}
          <Link href="/programmes/nouveau" className="font-semibold text-orange-600">
            Créer un programme
          </Link>
        </p>
      </main>
    );
  }

  const firstDay = startOfMonth(moisCourant);
  const totalJours = daysInMonth(moisCourant);
  const decalage = (firstDay.getDay() + 6) % 7; // lundi = 0

  return (
    <main className="px-4 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Planning</h1>
        <Link href="/programmes/nouveau" className="flex items-center gap-1 rounded-full bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white">
          <Plus size={14} /> Nouveau
        </Link>
      </div>

      <div className="mb-4 flex rounded-full bg-neutral-100 p-1">
        <button
          onClick={() => setVue("liste")}
          className={clsx("flex-1 flex items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold", vue === "liste" ? "bg-white shadow-sm" : "text-neutral-500")}
        >
          <List size={14} /> Liste
        </button>
        <button
          onClick={() => setVue("calendrier")}
          className={clsx("flex-1 flex items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold", vue === "calendrier" ? "bg-white shadow-sm" : "text-neutral-500")}
        >
          <CalendarDays size={14} /> Calendrier
        </button>
      </div>

      {vue === "liste" ? (
        <div>
          <BandeauRetard programme={programmeActif} />

          {echangeDepuis && (
            <div className="sticky top-2 z-30 mb-3 flex items-center justify-between gap-2 rounded-xl bg-sky-600 p-3 text-xs text-white shadow">
              <span className="flex items-center gap-1.5">
                <ArrowLeftRight size={14} /> Touche la séance à échanger avec « {echangeDepuis.titre} »
              </span>
              <button onClick={() => setEchangeDepuis(null)} className="shrink-0 rounded-lg bg-white/20 px-2 py-1 font-semibold">
                Annuler
              </button>
            </div>
          )}

          {(
            [
              ["retard", "En retard", groupes.retard],
              ["aujourdhui", "Aujourd'hui", groupes.aujourdhui],
              ["semaine", "Cette semaine", groupes.semaine],
              ["plusTard", "À venir", groupes.plusTard],
            ] as [string, string, Session[]][]
          ).map(
            ([id, titre, liste]) =>
              liste.length > 0 && (
                <section key={id} className="mb-5">
                  <h2 className={clsx("mb-2 text-sm font-semibold", id === "retard" ? "text-rose-700" : "text-neutral-700")}>
                    {titre} <span className="font-normal text-neutral-400">({liste.length})</span>
                  </h2>
                  <div className="space-y-3">
                    {liste.map((s) =>
                      echangeDepuis ? (
                        <SessionCard
                          key={s.id}
                          session={s}
                          selectionnee={s.id === echangeDepuis.id}
                          onSelect={() => {
                            if (s.id !== echangeDepuis.id) swapSessions(echangeDepuis.id, s.id);
                            setEchangeDepuis(null);
                          }}
                        />
                      ) : (
                        <SessionSwipe key={s.id} session={s} onDecaler={() => setActionsPour(s)} onEchanger={() => setEchangeDepuis(s)} />
                      )
                    )}
                  </div>
                </section>
              )
          )}

          {groupes.terminees.length > 0 && (
            <section className="mb-5">
              <button onClick={() => setVoirTerminees((v) => !v)} className="mb-2 flex w-full items-center justify-between text-sm font-semibold text-neutral-700">
                <span>
                  Terminées et sautées <span className="font-normal text-neutral-400">({groupes.terminees.length})</span>
                </span>
                <ChevronDown size={18} className={clsx("transition-transform", voirTerminees && "rotate-180")} />
              </button>
              {voirTerminees && (
                <div className="space-y-3">
                  {groupes.terminees.map((s) => (
                    <SessionCard key={s.id} session={s} />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setMoisCourant(new Date(moisCourant.getFullYear(), moisCourant.getMonth() - 1, 1))}>
              <ChevronLeft size={20} />
            </button>
            <p className="text-sm font-semibold capitalize">
              {moisCourant.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
            </p>
            <button onClick={() => setMoisCourant(new Date(moisCourant.getFullYear(), moisCourant.getMonth() + 1, 1))}>
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-neutral-400">
            {["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map((j) => (
              <div key={j}>{j}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: decalage }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: totalJours }).map((_, i) => {
              const dateIso = toISO(new Date(moisCourant.getFullYear(), moisCourant.getMonth(), i + 1));
              const sessionsJour = sessionsParDate.get(dateIso) ?? [];
              const estAujourdhui = dateIso === today;
              const typesJour = sessionsJour.flatMap((s) => s.typesPrincipaux);
              const typesUniques = Array.from(new Set(typesJour)); // toutes les catégories du jour (la mobilité, en fin de séance, était coupée avant)
              const sessionFaite = sessionsJour.some((s) => s.status === "faite");
              const enRetard = sessionsJour.some((s) => (s.status === "a_venir" || s.status === "deplacee") && s.date < today);
              return (
                <div
                  key={dateIso}
                  className={clsx(
                    "flex aspect-square flex-col items-center justify-between overflow-hidden rounded-lg border pb-1 pt-1.5 text-xs",
                    estAujourdhui ? "border-orange-400 bg-orange-50" : enRetard ? "border-rose-300 bg-rose-50" : sessionFaite ? "border-emerald-200 bg-emerald-50" : "border-neutral-100",
                    sessionsJour.length > 0 && "font-semibold"
                  )}
                >
                  <span className={clsx(sessionFaite && "text-neutral-400 line-through")}>{i + 1}</span>
                  {typesUniques.length > 0 && (
                    <div className="flex w-full gap-px px-1">
                      {typesUniques.map((t) => (
                        <span
                          key={t}
                          className={clsx("h-1 flex-1 rounded-full", EXERCISE_TYPE_COLORS[t]?.dot ?? "bg-neutral-400")}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
            {/* Légende limitée aux catégories réellement présentes dans le programme */}
            {(Object.keys(EXERCISE_TYPE_LABELS) as ExerciseType[]).filter((t) => typesPresents.has(t)).map((t) => (
              <div key={t} className="flex items-center gap-1 text-[10px] text-neutral-500">
                <span className={clsx("h-1 w-3 rounded-full", EXERCISE_TYPE_COLORS[t].dot)} />
                {EXERCISE_TYPE_LABELS[t]}
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-700">Séances du mois</h2>
            {sessions
              .filter((s) => s.date.slice(0, 7) === toISO(moisCourant).slice(0, 7))
              .map((s) => (
                <SessionCard key={s.id} session={s} />
              ))}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-neutral-400">
        Astuce : glisse une séance vers la gauche pour la décaler ou la sauter, vers la droite pour l&apos;échanger avec une autre.
      </p>
      {actionsPour && (
        <ActionsSeance
          session={actionsPour}
          programme={programmeActif}
          onClose={() => setActionsPour(null)}
          onEchanger={() => {
            setEchangeDepuis(actionsPour);
            setActionsPour(null);
            setVue("liste");
          }}
        />
      )}
    </main>
  );
}
