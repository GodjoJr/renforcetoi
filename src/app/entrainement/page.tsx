"use client";
import { useStore, getProchaineSession } from "@/lib/store";
import SessionCard from "@/components/SessionCard";
import Link from "next/link";
import BandeauRetard from "@/components/BandeauRetard";

export default function EntrainementIndexPage() {
  const programs = useStore((s) => s.programs);
  const programmeActif = programs.find((p) => p.statut === "actif");
  const prochaine = getProchaineSession(programs);
  const historique = programmeActif?.sessions.filter((s) => s.status === "faite" || s.status === "manquee").sort((a, b) => b.date.localeCompare(a.date)) ?? [];

  if (!programmeActif) {
    return (
      <main className="px-4 pt-6">
        <h1 className="mb-4 text-xl font-bold">Entraînement</h1>
        <p className="rounded-xl bg-white p-4 text-sm text-neutral-500">
          Aucun programme actif.{" "}
          <Link href="/programmes/nouveau" className="font-semibold text-orange-600">
            Créer un programme
          </Link>
        </p>
      </main>
    );
  }

  return (
    <main className="px-4 pt-6">
      <h1 className="mb-4 text-xl font-bold">Entraînement</h1>
      <BandeauRetard programme={programmeActif} />
      {prochaine && (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-neutral-700">Prochaine séance</h2>
          <SessionCard session={prochaine} />
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Historique ({historique.length})</h2>
        <p className="-mt-1 mb-2 text-xs text-neutral-400">Séances terminées et sautées, de la plus récente à la plus ancienne.</p>
        <div className="space-y-3">
          {historique.map((s) => (
            <SessionCard key={s.id} session={s} />
          ))}
          {historique.length === 0 && <p className="text-sm text-neutral-400">Aucune séance complétée pour l&apos;instant.</p>}
        </div>
      </section>
    </main>
  );
}
