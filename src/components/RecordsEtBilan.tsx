"use client";
import { useEffect, useState } from "react";
import { Program } from "@/types";
import { GamiStats, todayISO, weekStart, addDays, sessionXp, titreNiveau, accord } from "@/lib/gamification";
import { Genre } from "@/types";
import { labelObjectif } from "@/lib/programGenerator";
import { Bilan, dessinerBilan, enregistrerImage } from "@/lib/bilan";
import { ImageDown, Trophy } from "lucide-react";

export function Records({ stats }: { stats: GamiStats }) {
  const records = [
    { emoji: "🏅", valeur: stats.meilleureSemaine, label: "Meilleure semaine (séances)" },
    { emoji: "🔥", valeur: stats.streakRecord, label: "Plus longue série" },
    { emoji: "🗓️", valeur: stats.semainesCompletes, label: "Semaines complètes" },
    { emoji: "❄️", valeur: stats.freezesUtilises, label: "Séries sauvées par un gel" },
  ];
  return (
    <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
        <Trophy size={16} /> Records personnels
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {records.map((r) => (
          <div key={r.label} className="rounded-lg bg-neutral-50 p-2.5">
            <p className="text-lg font-bold">
              {r.emoji} {r.valeur}
            </p>
            <p className="text-[11px] text-neutral-500">{r.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function bilanSemaine(programs: Program[], stats: GamiStats, genre?: Genre): Bilan {
  const debut = weekStart(todayISO());
  const fin = addDays(debut, 6);
  const sessions = programs.flatMap((p) => p.sessions).filter((s) => s.date >= debut && s.date <= fin);
  const faites = sessions.filter((s) => s.status === "faite");
  const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  return {
    titre: "Ma semaine",
    sousTitre: `du ${fmt(debut)} au ${fmt(fin)}`,
    lignes: [
      { emoji: "💪", valeur: `${faites.length}/${sessions.length}`, label: "séances réalisées" },
      { emoji: "⚡", valeur: `+${faites.reduce((a, s) => a + sessionXp(s), 0)} XP`, label: "gagnés cette semaine" },
      { emoji: "🔥", valeur: String(stats.streak), label: "séances d'affilée" },
      { emoji: "⭐", valeur: `Niveau ${stats.niveau.niveau}`, label: titreNiveau(stats.niveau.niveau, genre) },
    ],
    pied: "Un pas de plus vers la ligne d'arrivée",
  };
}

function bilanProgramme(p: Program, stats: GamiStats, genre?: Genre): Bilan {
  const faites = p.sessions.filter((s) => s.status === "faite");
  const passees = p.sessions.filter((s) => s.date <= todayISO());
  const regularite = passees.length ? Math.round((passees.filter((s) => s.status === "faite").length / passees.length) * 100) : 0;
  return {
    titre: "Mon programme",
    sousTitre: `Objectif ${labelObjectif(p.objectif)}`,
    lignes: [
      { emoji: "💪", valeur: `${faites.length}/${p.sessions.length}`, label: "séances réalisées" },
      { emoji: "🎯", valeur: `${regularite}%`, label: "de régularité" },
      { emoji: "🔥", valeur: String(stats.streakRecord), label: "plus longue série" },
      { emoji: "⭐", valeur: `${stats.xp} XP`, label: `Niveau ${stats.niveau.niveau} · ${titreNiveau(stats.niveau.niveau, genre)}` },
    ],
    pied: accord(genre, "Prête pour le jour J", "Prêt pour le jour J", "Cap sur le jour J"),
  };
}

export function BilanPartageable({ programs, programme, stats, genre }: { programs: Program[]; programme: Program; stats: GamiStats; genre?: Genre }) {
  const [type, setType] = useState<"semaine" | "programme">("semaine");
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    let annule = false;
    let url = "";
    const b = type === "semaine" ? bilanSemaine(programs, stats, genre) : bilanProgramme(programme, stats, genre);
    dessinerBilan(b).then((blob) => {
      if (annule) return;
      url = URL.createObjectURL(blob);
      setImage({ blob, url });
    });
    return () => {
      annule = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [type, programs, programme, stats, genre]);

  return (
    <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-neutral-700">Bilan à partager</h2>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(["semaine", "programme"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={`rounded-xl border py-2 text-xs font-semibold ${type === t ? "border-sky-500 bg-sky-50 text-sky-700" : "border-neutral-200 text-neutral-600"}`}
          >
            {t === "semaine" ? "Cette semaine" : "Programme"}
          </button>
        ))}
      </div>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt="Aperçu du bilan" className="mx-auto w-2/3 rounded-xl shadow" style={{ WebkitTouchCallout: "default" }} />
      )}
      <button
        onClick={() => image && enregistrerImage(image.blob, `renforcetoi-bilan-${type}.png`)}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-sm font-semibold text-white"
      >
        <ImageDown size={16} /> Enregistrer dans la galerie
      </button>
      <p className="mt-2 text-center text-[11px] text-neutral-400">
        Sur iPhone, choisis « Enregistrer l&apos;image » dans le menu qui s&apos;ouvre. Tu peux aussi faire un appui long sur l&apos;aperçu.
      </p>
    </section>
  );
}
