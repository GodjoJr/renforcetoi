"use client";
import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid } from "recharts";
import { formatDateShort } from "@/lib/utils";

export default function StatistiquesPage() {
  const { programs, profile } = useStore();
  const programmeActif = programs.find((p) => p.statut === "actif");

  const seancesFaites = useMemo(
    () => (programmeActif?.sessions.filter((s) => s.status === "faite" && s.feedbackApres) ?? []).sort((a, b) => a.date.localeCompare(b.date)),
    [programmeActif]
  );

  const dataDifficulte = seancesFaites.map((s) => ({
    date: formatDateShort(s.date),
    difficulte: s.feedbackApres!.difficulte,
    douleur: s.feedbackApres!.douleur,
  }));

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

  if (!programmeActif) {
    return (
      <main className="px-4 pt-6">
        <h1 className="mb-4 text-xl font-bold">Statistiques</h1>
        <p className="rounded-xl bg-white p-4 text-sm text-neutral-500">Crée un programme pour voir tes statistiques apparaître ici.</p>
      </main>
    );
  }

  return (
    <main className="px-4 pt-6">
      <h1 className="mb-4 text-xl font-bold">Statistiques</h1>

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-bold text-orange-600">{tauxRegularite}%</p>
          <p className="text-xs text-neutral-500">Régularité</p>
        </div>
        <div className="rounded-xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-bold text-violet-600">{profile.totalSeancesCompletees}</p>
          <p className="text-xs text-neutral-500">Séances complétées</p>
        </div>
      </div>

      <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Séances par semaine</h2>
        <div className="h-48 w-full">
          <ResponsiveContainer>
            <BarChart data={parSemaine}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="semaine" fontSize={11} />
              <YAxis allowDecimals={false} fontSize={11} width={24} />
              <Tooltip />
              <Bar dataKey="seances" fill="#FF6B4A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Difficulté &amp; douleur ressenties</h2>
        {dataDifficulte.length > 0 ? (
          <div className="h-48 w-full">
            <ResponsiveContainer>
              <LineChart data={dataDifficulte}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="date" fontSize={11} />
                <YAxis domain={[0, 5]} fontSize={11} width={20} />
                <Tooltip />
                <Line type="monotone" dataKey="difficulte" stroke="#7C3AED" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="douleur" stroke="#F43F5E" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-neutral-400">Pas encore assez de données.</p>
        )}
      </section>
    </main>
  );
}
