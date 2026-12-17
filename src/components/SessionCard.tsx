"use client";
import Link from "next/link";
import { Session } from "@/types";
import ExerciseTypeBadge from "./ExerciseTypeBadge";
import { formatDateLong } from "@/lib/utils";
import { todayISO } from "@/lib/gamification";
import { Clock, CheckCircle2, CalendarClock, SkipForward, AlertCircle } from "lucide-react";
import clsx from "clsx";

type Etat = "faite" | "sautee" | "retard" | "aujourdhui" | "a_venir";

function etatSeance(s: Session, today: string): Etat {
  if (s.status === "faite") return "faite";
  if (s.status === "manquee") return "sautee";
  if (s.date < today) return "retard";
  if (s.date === today) return "aujourdhui";
  return "a_venir";
}

const STYLE: Record<Etat, string> = {
  faite: "border-emerald-200 bg-emerald-50/50",
  sautee: "border-neutral-200 bg-neutral-50 opacity-60",
  retard: "border-rose-300 bg-rose-50/60",
  aujourdhui: "border-orange-300 bg-orange-50/60 shadow-sm",
  a_venir: "border-neutral-200 bg-white",
};

const PASTILLE: Partial<Record<Etat, { texte: string; classe: string; icone: React.ReactNode }>> = {
  faite: { texte: "Terminée", classe: "bg-emerald-100 text-emerald-700", icone: <CheckCircle2 size={12} /> },
  sautee: { texte: "Sautée", classe: "bg-neutral-200 text-neutral-600", icone: <SkipForward size={12} /> },
  retard: { texte: "En retard", classe: "bg-rose-100 text-rose-700", icone: <AlertCircle size={12} /> },
  aujourdhui: { texte: "Aujourd'hui", classe: "bg-orange-100 text-orange-700", icone: null },
};

export default function SessionCard({
  session,
  onSelect,
  selectionnee,
  enAvant,
}: {
  session: Session;
  /** Si fourni, la carte devient un bouton (ex. choix de la séance à échanger) au lieu d'un lien. */
  onSelect?: () => void;
  selectionnee?: boolean;
  /** Mise en avant (Accueil) : fond coloré. */
  enAvant?: boolean;
}) {
  const etat = etatSeance(session, todayISO());
  const pastille = PASTILLE[etat];
  const classe = clsx(
    "block w-full rounded-2xl border p-4 text-left transition-shadow",
    enAvant ? "carte-en-avant" : STYLE[etat],
    selectionnee && "ring-2 ring-sky-400 ring-offset-2",
    onSelect && "ring-1 ring-sky-300"
  );
  const contenu = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium capitalize text-neutral-500">{formatDateLong(session.date)}</p>
          <h3 className={clsx("mt-0.5 font-semibold", etat === "sautee" ? "text-neutral-500 line-through" : "text-neutral-900")}>{session.titre}</h3>
        </div>
        {pastille && (
          <span className={clsx("flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", pastille.classe)}>
            {pastille.icone}
            {pastille.texte}
          </span>
        )}
      </div>
      {session.dateInitiale && session.dateInitiale !== session.date && etat !== "faite" && etat !== "sautee" && (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-600">
          <CalendarClock size={12} /> Déplacée (prévue le {formatDateLong(session.dateInitiale)})
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {session.typesPrincipaux.map((t) => (
          <ExerciseTypeBadge key={t} type={t} small />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1 text-xs text-neutral-500">
        <Clock size={14} />
        {session.dureeEstimeeMinutes} min · {session.exercises.length} exercices
      </div>
    </>
  );
  return onSelect ? (
    <button type="button" onClick={onSelect} className={classe}>
      {contenu}
    </button>
  ) : (
    <Link href={`/entrainement/seance?id=${session.id}`} className={clsx(classe, "hover:shadow-md")}>
      {contenu}
    </Link>
  );
}
