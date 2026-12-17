"use client";
import { useMemo } from "react";
import { Program } from "@/types";
import { addDays, parseISO, todayISO, weekStart } from "@/lib/gamification";
import clsx from "clsx";

const NB_SEMAINES = 17;
const JOURS = ["L", "", "M", "", "V", "", "D"];

type Etat = "vide" | "prevue" | "manquee" | "faite" | "faite2";

const COULEURS: Record<Etat, string> = {
  vide: "bg-neutral-100",
  prevue: "bg-sky-100",
  manquee: "bg-rose-200",
  faite: "bg-emerald-400",
  faite2: "bg-emerald-600",
};

// Grille façon GitHub : une colonne par semaine, une case par jour.
export default function CarteRegularite({ programs }: { programs: Program[] }) {
  const today = todayISO();
  const { colonnes, mois } = useMemo(() => {
    const parJour = new Map<string, { faites: number; prevues: number }>();
    for (const s of programs.flatMap((p) => (p.statut === "archive" ? p.sessions.filter((x) => x.status === "faite") : p.sessions))) {
      const jour = s.status === "faite" ? s.dateRealisation ?? s.date : s.date;
      const e = parJour.get(jour) ?? { faites: 0, prevues: 0 };
      if (s.status === "faite") e.faites++;
      else e.prevues++;
      parJour.set(jour, e);
    }
    const debut = addDays(weekStart(today), -7 * (NB_SEMAINES - 1));
    const colonnes: { jour: string; etat: Etat }[][] = [];
    const mois: string[] = [];
    for (let w = 0; w < NB_SEMAINES; w++) {
      const lundi = addDays(debut, w * 7);
      const col = [];
      for (let d = 0; d < 7; d++) {
        const jour = addDays(lundi, d);
        const e = parJour.get(jour);
        let etat: Etat = "vide";
        if (e?.faites) etat = e.faites > 1 ? "faite2" : "faite";
        else if (e?.prevues) etat = jour < today ? "manquee" : "prevue";
        col.push({ jour, etat });
      }
      colonnes.push(col);
      const m = parseISO(lundi).toLocaleDateString("fr-FR", { month: "short" });
      mois.push(w === 0 || lundi.slice(5, 7) !== addDays(lundi, -7).slice(5, 7) ? m : "");
    }
    return { colonnes, mois };
  }, [programs, today]);

  return (
    <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-neutral-700">Carte de régularité</h2>
      <div className="flex gap-1">
        <div className="flex flex-col gap-[3px] pt-4 text-[9px] leading-[14px] text-neutral-400">
          {JOURS.map((j, i) => (
            <span key={i} className="h-[14px]">
              {j}
            </span>
          ))}
        </div>
        <div className="flex flex-1 justify-between">
          {colonnes.map((col, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              <span className="h-[13px] text-[9px] text-neutral-400">{mois[w]}</span>
              {col.map((c) => (
                <div
                  key={c.jour}
                  title={c.jour}
                  className={clsx("h-[14px] w-[14px] rounded-[3px]", COULEURS[c.etat], c.jour === today && "ring-1 ring-neutral-700")}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-neutral-500">
        {(
          [
            ["faite", "Faite"],
            ["manquee", "Manquée"],
            ["prevue", "Prévue"],
          ] as [Etat, string][]
        ).map(([e, l]) => (
          <span key={e} className="flex items-center gap-1">
            <span className={clsx("h-2.5 w-2.5 rounded-sm", COULEURS[e])} /> {l}
          </span>
        ))}
      </div>
    </section>
  );
}
