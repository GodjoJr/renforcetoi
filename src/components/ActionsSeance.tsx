"use client";
import { useState } from "react";
import { Program, Session } from "@/types";
import { useStore } from "@/lib/store";
import { addDays, todayISO } from "@/lib/gamification";
import { prochainJourDispo } from "@/lib/replanification";
import { formatDateLong } from "@/lib/utils";
import { ArrowLeftRight, SkipForward, X } from "lucide-react";

/** Feuille d'actions en bas d'écran : décaler, échanger ou sauter une séance. */
export default function ActionsSeance({
  session,
  programme,
  onEchanger,
  onClose,
}: {
  session: Session;
  programme: Program;
  onEchanger: () => void;
  onClose: () => void;
}) {
  const moveSession = useStore((s) => s.moveSession);
  const skipSession = useStore((s) => s.skipSession);
  const [date, setDate] = useState("");
  const [confirmerSaut, setConfirmerSaut] = useState(false);

  const t = todayISO();
  const enRetard = session.date < t;
  const choix = (
    enRetard
      ? [
          { label: "Aujourd'hui", date: t },
          { label: "Demain", date: addDays(t, 1) },
          { label: "Prochain jour dispo", date: prochainJourDispo(programme, t) },
        ]
      : [
          { label: "Lendemain", date: addDays(session.date, 1) },
          { label: "2 jours après", date: addDays(session.date, 2) },
          { label: "Prochain jour dispo", date: prochainJourDispo(programme, session.date) },
        ]
  ).filter((c, i, arr) => arr.findIndex((x) => x.date === c.date) === i);

  function decaler(d: string) {
    moveSession(session.id, d);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="mx-auto w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Actions sur la séance"
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <p className="text-xs capitalize text-neutral-500">{formatDateLong(session.date)}</p>
            <h2 className="font-semibold">{session.titre}</h2>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="text-neutral-400">
            <X size={20} />
          </button>
        </div>

        <p className="mb-2 text-xs font-semibold text-neutral-500">Décaler à</p>
        <div className="grid grid-cols-3 gap-2">
          {choix.map((c) => (
            <button key={c.label} onClick={() => decaler(c.date)} className="rounded-xl border border-neutral-200 p-2 text-xs">
              <span className="block font-semibold">{c.label}</span>
              <span className="block capitalize text-neutral-500">
                {new Date(`${c.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            type="date"
            min={t}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-neutral-200 p-2 text-sm"
            aria-label="Choisir une autre date"
          />
          <button disabled={!date} onClick={() => decaler(date)} className="rounded-xl bg-neutral-800 px-4 text-xs font-semibold text-white disabled:opacity-40">
            OK
          </button>
        </div>

        <button onClick={onEchanger} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sky-50 py-3 text-sm font-semibold text-sky-700">
          <ArrowLeftRight size={16} /> Échanger avec une autre séance
        </button>

        {confirmerSaut ? (
          <div className="mt-2 rounded-xl bg-neutral-100 p-3 text-xs text-neutral-600">
            La séance sera marquée « sautée » et le reste du planning ne bouge pas. Un jeton de gel protégera ta série si tu en as un.
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmerSaut(false)} className="rounded-lg border border-neutral-300 py-2 font-semibold">
                Annuler
              </button>
              <button
                onClick={() => {
                  skipSession(session.id);
                  onClose();
                }}
                className="rounded-lg bg-neutral-800 py-2 font-semibold text-white"
              >
                Sauter
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmerSaut(true)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-neutral-500">
            <SkipForward size={16} /> Sauter cette séance
          </button>
        )}
      </div>
    </div>
  );
}
