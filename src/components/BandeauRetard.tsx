"use client";
import { useState } from "react";
import { Program } from "@/types";
import { useStore } from "@/lib/store";
import { seancesEnRetard } from "@/lib/replanification";
import { AlertCircle } from "lucide-react";

/** Proposé dès qu'au moins une séance passée n'a été ni faite ni sautée. */
export default function BandeauRetard({ programme }: { programme: Program }) {
  const rattraperRetard = useStore((s) => s.rattraperRetard);
  const [info, setInfo] = useState<string | null>(null);
  const retard = seancesEnRetard(programme);

  if (retard.length === 0)
    return info ? <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">{info}</p> : null;

  const n = retard.length;
  return (
    <section className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-rose-800">
        <AlertCircle size={16} /> {n} séance{n > 1 ? "s" : ""} en retard
      </p>
      <p className="mt-1 text-xs text-rose-700">
        Pas de panique. Tu peux reprendre là où tu en étais (le planning se décale sur tes jours disponibles, sans dépasser la date de la course), ou
        passer ces séances et repartir du planning prévu.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            const sautees = rattraperRetard(programme.id, "replanifier");
            setInfo(
              sautees > 0
                ? `Planning recalé. ${sautees} séance${sautees > 1 ? "s" : ""} ne rentrai${sautees > 1 ? "ent" : "t"} plus avant la course et ${sautees > 1 ? "ont" : "a"} été sautée${sautees > 1 ? "s" : ""}.`
                : "Planning recalé : tu reprends là où tu en étais."
            );
          }}
          className="rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white"
        >
          Reprendre là où j&apos;en étais
        </button>
        <button
          onClick={() => {
            rattraperRetard(programme.id, "passer");
            setInfo("Séances en retard passées : on repart du planning prévu.");
          }}
          className="rounded-xl border border-rose-300 bg-white py-2.5 text-xs font-semibold text-rose-700"
        >
          Passer ces séances
        </button>
      </div>
    </section>
  );
}
