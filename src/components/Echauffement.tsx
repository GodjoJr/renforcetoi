"use client";
import { useState } from "react";
import { Flame, Play, ChevronDown } from "lucide-react";
import { echauffementPourDuree } from "@/lib/echauffement";
import type { useMinuteur } from "@/components/Minuteur";
import clsx from "clsx";

/** Carte d'échauffement en début de séance, lancée avec le minuteur. */
export default function Echauffement({ minutes, minuteur }: { minutes: number; minuteur: ReturnType<typeof useMinuteur> }) {
  const mouvements = echauffementPourDuree(minutes);
  const total = mouvements.reduce((t, m) => t + m.secondes, 0);
  const [ouvert, setOuvert] = useState(false);
  const [lance, setLance] = useState(false);

  return (
    <div className={clsx("rounded-2xl border p-4", lance ? "border-emerald-200 bg-emerald-50/50" : "border-orange-200 bg-orange-50/60")}>
      <button onClick={() => setOuvert((v) => !v)} className="flex w-full items-center justify-between text-left">
        <span className="flex items-center gap-2 font-semibold">
          <Flame size={18} className="text-orange-500" /> Échauffement · {Math.floor(total / 60)}{total % 60 ? ` min ${total % 60}` : " min"}
        </span>
        <ChevronDown size={18} className={clsx("text-neutral-400 transition-transform", ouvert && "rotate-180")} />
      </button>
      {ouvert && (
        <ol className="mt-3 space-y-1.5 text-sm">
          {mouvements.map((m, i) => (
            <li key={m.nom} className="flex gap-2">
              <span className="w-5 shrink-0 text-neutral-400">{i + 1}.</span>
              <span>
                <span className="font-medium">{m.nom}</span> <span className="text-neutral-400">· {m.secondes} s</span>
                <span className="block text-xs text-neutral-500">{m.consigne}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <button
        onClick={() => {
          setLance(true);
          minuteur.lancer(mouvements.map((m) => ({ type: "effort" as const, label: `Échauffement · ${m.nom}`, secondes: m.secondes })));
        }}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white"
      >
        <Play size={16} /> {lance ? "Relancer l'échauffement" : "Lancer l'échauffement guidé"}
      </button>
    </div>
  );
}
