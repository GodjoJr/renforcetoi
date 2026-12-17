"use client";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid } from "recharts";

export default function GraphiquesStats({
  parSemaine,
  dataDifficulte,
  semaine = true,
  difficulte = true,
}: {
  semaine?: boolean;
  difficulte?: boolean;
  parSemaine: { semaine: string; seances: number }[];
  dataDifficulte: { date: string; difficulte: number; douleur: number }[];
}) {
  return (
    <>
      {semaine && (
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

      )}
      {difficulte && (
      <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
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
      )}
    </>
  );
}
