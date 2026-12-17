"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import SessionCard from "@/components/SessionCard";
import { EXERCISE_TYPE_COLORS, EXERCISE_TYPE_LABELS, ExerciseType } from "@/types";
import { JOURS_SEMAINE_COURT } from "@/lib/utils";
import clsx from "clsx";
import { List, CalendarDays, Plus, ChevronLeft, ChevronRight } from "lucide-react";

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export default function PlanningPage() {
  const { programs, moveSession } = useStore();
  const [vue, setVue] = useState<"calendrier" | "liste">("liste");
  const [moisCourant, setMoisCourant] = useState(() => startOfMonth(new Date()));
  const [deplacementSessionId, setDeplacementSessionId] = useState<string | null>(null);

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
        <div className="space-y-3">
          {sessions.map((s) => (
            <SessionCard key={s.id} session={s} />
          ))}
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
              const dateIso = new Date(moisCourant.getFullYear(), moisCourant.getMonth(), i + 1).toISOString().slice(0, 10);
              const sessionsJour = sessionsParDate.get(dateIso) ?? [];
              const estAujourdhui = dateIso === new Date().toISOString().slice(0, 10);
              const typesJour = sessionsJour.flatMap((s) => s.typesPrincipaux);
              const typesUniques = Array.from(new Set(typesJour)).slice(0, 3);
              const sessionFaite = sessionsJour.some((s) => s.status === "faite");
              return (
                <div
                  key={dateIso}
                  className={clsx(
                    "flex aspect-square flex-col items-center justify-between overflow-hidden rounded-lg border pb-1 pt-1.5 text-xs",
                    estAujourdhui ? "border-orange-400 bg-orange-50" : "border-neutral-100",
                    sessionsJour.length > 0 && "font-semibold"
                  )}
                >
                  <span className={clsx(sessionFaite && "text-neutral-400 line-through")}>{i + 1}</span>
                  {typesUniques.length > 0 && (
                    <div className="flex w-full gap-0.5 px-1">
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
            {(Object.keys(EXERCISE_TYPE_LABELS) as ExerciseType[]).map((t) => (
              <div key={t} className="flex items-center gap-1 text-[10px] text-neutral-500">
                <span className={clsx("h-1 w-3 rounded-full", EXERCISE_TYPE_COLORS[t].dot)} />
                {EXERCISE_TYPE_LABELS[t]}
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-700">Séances du mois</h2>
            {sessions
              .filter((s) => s.date.slice(0, 7) === moisCourant.toISOString().slice(0, 7))
              .map((s) => (
                <SessionCard key={s.id} session={s} />
              ))}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-neutral-400">
        Astuce : ouvre une séance pour la déplacer en cas d&apos;imprévu, directement depuis son détail.
      </p>
    </main>
  );
}
