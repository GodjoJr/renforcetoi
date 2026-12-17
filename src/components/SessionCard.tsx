"use client";
import Link from "next/link";
import { Session } from "@/types";
import ExerciseTypeBadge from "./ExerciseTypeBadge";
import { formatDateLong, isToday } from "@/lib/utils";
import { Clock, CheckCircle2, CalendarClock } from "lucide-react";
import clsx from "clsx";

export default function SessionCard({ session }: { session: Session }) {
  const done = session.status === "faite";
  const today = isToday(session.date);
  return (
    <Link
      href={`/entrainement/${session.id}`}
      className={clsx(
        "block rounded-2xl border p-4 transition-shadow hover:shadow-md",
        done ? "border-neutral-200 bg-neutral-50 opacity-80" : today ? "border-orange-300 bg-orange-50/60 shadow-sm" : "border-neutral-200 bg-white"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium capitalize text-neutral-500">{formatDateLong(session.date)}</p>
          <h3 className="mt-0.5 font-semibold text-neutral-900">{session.titre}</h3>
        </div>
        {done ? (
          <CheckCircle2 className="shrink-0 text-emerald-500" size={22} />
        ) : session.status === "deplacee" ? (
          <CalendarClock className="shrink-0 text-amber-500" size={20} />
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {session.typesPrincipaux.map((t) => (
          <ExerciseTypeBadge key={t} type={t} small />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1 text-xs text-neutral-500">
        <Clock size={14} />
        {session.dureeEstimeeMinutes} min · {session.exercises.length} exercices
      </div>
    </Link>
  );
}
