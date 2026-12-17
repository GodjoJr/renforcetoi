"use client";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { formatDateShort } from "@/lib/utils";
import { computeStats } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import { computeVolume, alerteDouleur } from "@/lib/statsVolume";
import CarteRegularite from "@/components/CarteRegularite";
import { Records } from "@/components/RecordsEtBilan";
import { Volume, RepartitionTypes, Muscles, Exercices, AlerteDouleur } from "@/components/StatsVolume";
import { Settings, X } from "lucide-react";
import dynamic from "next/dynamic";
import { chargerBilan, chargerGraphiques, ouRepli } from "@/lib/modulesDifferes";

// Recharts pèse lourd : chargé à part pour afficher le reste de la page tout de suite.
// Bilan (dessin sur canvas) chargé à part : il est en bas de page.
const BilanPartageable = dynamic(() => ouRepli(chargerBilan().then((m) => m.BilanPartageable)), {
  ssr: false,
  loading: () => <div className="mb-6 h-40 animate-pulse rounded-xl bg-white shadow-sm" />,
});
const Graphiques = dynamic(() => ouRepli(chargerGraphiques().then((m) => m.default)), {
  ssr: false,
  loading: () => <div className="mb-6 h-60 animate-pulse rounded-xl bg-white shadow-sm" />,
});

// Ordre d'affichage des blocs, et libellés du sélecteur.
const BLOCS = [
  { id: "resume", label: "Régularité et total" },
  { id: "douleur", label: "Alerte douleur" },
  { id: "carte", label: "Carte de régularité" },
  { id: "records", label: "Records personnels" },
  { id: "volume", label: "Volume (répétitions, gainage, temps…)" },
  { id: "types", label: "Répartition par type" },
  { id: "muscles", label: "Muscles les plus travaillés" },
  { id: "exercices", label: "Exercice le plus pratiqué / jamais faits" },
  { id: "semaine", label: "Séances par semaine" },
  { id: "difficulte", label: "Difficulté et douleur ressenties" },
  { id: "bilan", label: "Bilan à partager" },
] as const;

export default function StatistiquesPage() {
  const programs = useStore((s) => s.programs);
  const genre = useStore((s) => s.profile.genre);
  const codesActives = useStore((s) => s.profile.codesActives);
  const statsMasquees = useStore((s) => s.profile.statsMasquees);
  const updateProfile = useStore((s) => s.updateProfile);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);

  const masquees = useMemo(() => new Set(statsMasquees ?? []), [statsMasquees]);
  const voir = (id: string) => !masquees.has(id);
  function basculer(id: string) {
    const next = new Set(masquees);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    updateProfile({ statsMasquees: [...next] });
  }

  const programmeActif = programs.find((p) => p.statut === "actif");
  const stats = useMemo(() => computeStats(programs, extrasDepuisCodes(codesActives)), [programs, codesActives]);
  const volume = useMemo(() => computeVolume(programs), [programs]);
  const douleur = useMemo(() => alerteDouleur(programs), [programs]);

  const seancesFaites = useMemo(
    () => (programmeActif?.sessions.filter((s) => s.status === "faite" && s.feedbackApres) ?? []).sort((a, b) => a.date.localeCompare(b.date)),
    [programmeActif]
  );

  const dataDifficulte = useMemo(
    () =>
      seancesFaites.map((s) => ({
        date: formatDateShort(s.date),
        difficulte: s.feedbackApres!.difficulte,
        douleur: s.feedbackApres!.douleur,
      })),
    [seancesFaites]
  );

  const parSemaine = useMemo(() => {
    const map = new Map<number, number>();
    (programmeActif?.sessions ?? []).forEach((s) => {
      if (s.status === "faite") map.set(s.semaine, (map.get(s.semaine) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([semaine, nb]) => ({ semaine: `S${semaine}`, seances: nb }));
  }, [programmeActif]);

  const tauxRegularite = useMemo(() => {
    if (!programmeActif) return 0;
    const passees = programmeActif.sessions.filter((s) => s.date <= new Date().toISOString().slice(0, 10));
    if (passees.length === 0) return 0;
    const faites = passees.filter((s) => s.status === "faite").length;
    return Math.round((faites / passees.length) * 100);
  }, [programmeActif]);

  const entete = (
    <header className="mb-4 flex items-center justify-between">
      <h1 className="text-xl font-bold">Statistiques</h1>
      {programmeActif && (
        <button
          onClick={() => setReglagesOuverts((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-600 shadow-sm"
          aria-label="Choisir les statistiques affichées"
          aria-expanded={reglagesOuverts}
        >
          {reglagesOuverts ? <X size={18} /> : <Settings size={18} />}
        </button>
      )}
    </header>
  );

  if (!programmeActif) {
    return (
      <main className="px-4 pt-6">
        {entete}
        <p className="rounded-xl bg-white p-4 text-sm text-neutral-500">Crée un programme pour voir tes statistiques apparaître ici.</p>
      </main>
    );
  }

  const aucune = BLOCS.every((b) => !voir(b.id));

  return (
    <main className="px-4 pt-6">
      {entete}

      {reglagesOuverts && (
        <section className="mb-5 rounded-xl bg-white p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-700">Statistiques affichées</h2>
            <button
              onClick={() => updateProfile({ statsMasquees: aucune ? [] : BLOCS.map((b) => b.id) })}
              className="text-xs font-semibold text-orange-600"
            >
              {aucune ? "Tout afficher" : "Tout masquer"}
            </button>
          </div>
          <div className="space-y-1">
            {BLOCS.map((b) => (
              <label key={b.id} className="flex items-center gap-3 py-1 text-sm">
                <input type="checkbox" checked={voir(b.id)} onChange={() => basculer(b.id)} className="h-4 w-4 accent-orange-500" />
                {b.label}
              </label>
            ))}
          </div>
        </section>
      )}

      {voir("resume") && (
        <div className="mb-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white p-3 shadow-sm">
            <p className="text-2xl font-bold text-orange-600">{tauxRegularite}%</p>
            <p className="text-xs text-neutral-500">Régularité</p>
          </div>
          <div className="rounded-xl bg-white p-3 shadow-sm">
            <p className="text-2xl font-bold text-violet-600">{stats.total}</p>
            <p className="text-xs text-neutral-500">Séances complétées</p>
          </div>
        </div>
      )}
      {voir("douleur") && <AlerteDouleur a={douleur} />}
      {voir("carte") && <CarteRegularite programs={programs} />}
      {voir("records") && <Records stats={stats} />}
      {voir("volume") && <Volume v={volume} />}
      {voir("types") && <RepartitionTypes v={volume} />}
      {voir("muscles") && <Muscles v={volume} />}
      {voir("exercices") && <Exercices v={volume} />}
      {(voir("semaine") || voir("difficulte")) && (
        <Graphiques parSemaine={parSemaine} dataDifficulte={dataDifficulte} semaine={voir("semaine")} difficulte={voir("difficulte")} />
      )}
      {voir("bilan") && <BilanPartageable programs={programs} programme={programmeActif} stats={stats} genre={genre} />}

      {aucune && !reglagesOuverts && (
        <p className="rounded-xl bg-white p-4 text-sm text-neutral-500">Aucune statistique sélectionnée. Touche la roue crantée pour en choisir.</p>
      )}
    </main>
  );
}
